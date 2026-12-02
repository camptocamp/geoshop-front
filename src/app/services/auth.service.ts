import { isJwtExpired } from '@app/helpers/jwt';
import { IIdentity } from '@app/models/IIdentity';
import { ApiService } from '@app/services/api.service';
import { AppState, getUser } from '@app/store';
import { oidcLogin, refreshToken, refreshTokenSuccess, sessionExpired } from '@app/store/auth/auth.action';

import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { BehaviorSubject, catchError, combineLatest, filter, map, Observable, of, switchMap, take, tap } from 'rxjs';

const TOKEN_REFRESH_INTERVAL = 120000;

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly user$ = this.store.select(getUser);
  private readonly _isAuthenticated = new BehaviorSubject<boolean>(false);
  private _refreshTokenInterval: NodeJS.Timeout;
  private silentAuthFailed = false;

  constructor(
    private readonly oidc: OidcSecurityService,
    private readonly store: Store<AppState>,
    private readonly router: Router,
    private readonly apiService: ApiService,
  ) {
    this.user$.pipe(map((user) => !!user)).subscribe(this._isAuthenticated);
    this.user$.pipe(filter((user) => !!user)).subscribe((user) => this.scheduleTokenRefresh(user));
  }

  public checkAuth() {
    // The user can come from the localStorage of an earlier visit.
    // We need to check if the stored session is still valid before proceeding with the OIDC authentication.
    this.validateStoredSession().subscribe(() => this.checkOidcAuth());
  }

  /**
   * Checks the tokens of the stored user:
   * - access token valid: nothing to do.
   * - access token expired, refresh token valid: get a new access token, with no redirect.
   * - both expired, or the refresh fails: remove the user, so the OIDC login can run.
   */
  private validateStoredSession(): Observable<void> {
    return this.user$.pipe(
      take(1),
      switchMap((user) => {
        if (!user || !isJwtExpired(user.token)) {
          return of(undefined);
        }
        const tokenRefresh = user.tokenRefresh;
        if (!tokenRefresh || isJwtExpired(tokenRefresh)) {
          this.store.dispatch(sessionExpired());
          return of(undefined);
        }
        return this.apiService.refreshToken(tokenRefresh).pipe(
          tap(({ access }) => this.store.dispatch(refreshTokenSuccess({ token: access }))),
          catchError(() => {
            this.store.dispatch(sessionExpired());
            return of(undefined);
          }),
          map(() => undefined),
        );
      }),
    );
  }

  private checkOidcAuth() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error') === "interaction_required") {
      this.silentAuthFailed = true;
      this.restoreState();
      return;
    }
    combineLatest([
      this.store.select(getUser),
      this.oidc.checkAuth()
    ]).subscribe(([gsAuth, oidcAuth]) => {
      if (!gsAuth && oidcAuth.isAuthenticated) {
        this.store.dispatch(oidcLogin(oidcAuth));
        this.silentAuthFailed = false;
      } else if (!gsAuth && !oidcAuth.isAuthenticated && !this.silentAuthFailed) {
        this.saveState();
        this.oidc.authorize(undefined, { customParams: { prompt: 'none' } });
      } else {
        this.restoreState();
      }
    });
  }

  private saveState() {
    window.sessionStorage.setItem("oidc_redirect", window.location.pathname);
  }

  private restoreState() {
    const originalTarget = window.sessionStorage.getItem("oidc_redirect");
    if (!originalTarget) {
      return
    }
    window.sessionStorage.removeItem("oidc_redirect");
    this.router.navigateByUrl(originalTarget.replace(/^\/de\//, "/"));
  }

  private scheduleTokenRefresh(user: Partial<IIdentity>) {
    if (!user || !user.tokenRefresh) {
      return;
    }
    const token = user.tokenRefresh;
    if (this._refreshTokenInterval) {
      clearInterval(this._refreshTokenInterval);
    }
    const store = this.store;
    this._refreshTokenInterval = setInterval(() => {
      store.dispatch(refreshToken({ token }));
    }, TOKEN_REFRESH_INTERVAL);
  }

  cleanup() {
    if (this._refreshTokenInterval) {
      clearInterval(this._refreshTokenInterval);
    }
  }

  get isAuthenticated(): Observable<boolean> {
    return this._isAuthenticated.asObservable();
  }
}
