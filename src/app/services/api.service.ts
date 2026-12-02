import { publicRequest } from '@app/interceptors/publicRequest';
import { IApiResponse } from '@app/models/IApi';
import {IFeed} from "@app/models/IFeed";
import { ICredentials, IIdentity } from '@app/models/IIdentity';
import { IMetadata } from '@app/models/IMetadata';
import { IProduct } from '@app/models/IProduct';
import { IUser, IUserChangeResponse, IUserToPost } from '@app/models/IUser';

import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import { ConfigService } from './config.service';

@Injectable({
  providedIn: 'root'
})
export class ApiService {

  private apiUrl: string | undefined;

  constructor(private http: HttpClient, private configService: ConfigService) { }

  private _getApiUrl() {
    if (!this.apiUrl) {
      this.apiUrl = this.configService.config?.apiUrl;
    }
  }

  find<T>(inputText: string, endpoint: string): Observable<IApiResponse<T> | null> {
    this._getApiUrl();

    const url = `${this.apiUrl}/${endpoint}/`;

    return this.http.get<IApiResponse<T> | null>(url, {
      params: { search: inputText }
    }).pipe(
      catchError(() => {
        return of(null);
      })
    );
  }

  getProducts(offset?: number, limit?: number) {
    this._getApiUrl();

    const url = new URL(`${this.apiUrl}/product/`);
    if (limit) {
      url.searchParams.append('limit', limit.toString());
    }
    if (offset) {
      url.searchParams.append('offset', offset.toString());
    }

    return this.http.get<IApiResponse<IProduct>>(url.toString(), publicRequest())
      .pipe(
        catchError(() => {
          return of(null);
        })
      );
  }

  getProductUpdateFeeds() {
    this._getApiUrl();
    const url = new URL(`${this.apiUrl}/feeds`);
    return this.http.get<IFeed[]>(url.toString(), publicRequest())
      .pipe(
        catchError(() => {
          return of(null);
        })
      );
  }


  getProduct(productid: number) {
    this._getApiUrl();

    const url = new URL(`${this.apiUrl}/product/${productid}/`);

    return this.http.get<IProduct>(url.toString(), publicRequest())
      .pipe(
        catchError(() => {
          return of(null);
        })
      );
  }

  loadMetadata(urlAsString?: string): Observable<IMetadata | null> {
    if (!urlAsString) {
      return of(null);
    }
    try {
      const url = new URL(urlAsString);
      return this.http.get<IMetadata>(url.toString())
        .pipe(
          catchError(() => {
            return of(null);
          })
        );
    } catch {
      return of(null);
    }
  }

  checkOidcToken(token: string): Observable<{ identity: Partial<IIdentity>; callbackUrl: string; }> {
    this._getApiUrl();

    const url = new URL(`${this.apiUrl}/oidc/token`);
    return this.http.post<{ access: string; refresh: string }>(url.toString(), { token })
      .pipe(
        switchMap(x => {
          return this.getProfile(x.access)
            .pipe(map(p => Object.assign({ token: x.access, tokenRefresh: x.refresh }, p)));
        }),
        map(x => {
          return {
            identity: x,
            callbackUrl: "/"
          };
        })
      );
  }

  login(authenticate: ICredentials, callbackUrl: string): Observable<{ identity: Partial<IIdentity>; callbackUrl: string; }> {
    this._getApiUrl();

    const url = new URL(`${this.apiUrl}/token/`);

    return this.http.post<{ access: string; refresh: string; }>(url.toString(), authenticate)
      .pipe(
        switchMap(x => {
          return this.getProfile(x.access)
            .pipe(map(p => Object.assign({ token: x.access, tokenRefresh: x.refresh }, p)));
        }),
        map(x => {
          return {
            identity: x,
            callbackUrl
          };
        })
      );
  }

  getProfile(token?: string) {
    this._getApiUrl();

    const headers = {
      Authorization: `Bearer ${token}`
    };

    return token ?
      this.http.get<IUser>(this.apiUrl + '/auth/current/', { headers }) :
      this.http.get<IUser>(this.apiUrl + '/auth/current/');
  }

  change(user: IUserToPost) {
    this._getApiUrl();

    return this.http.post<IUserChangeResponse | null>(this.apiUrl + '/auth/change/', user);
  }

  register(user: IIdentity) {
    this._getApiUrl();

    return this.http.post(this.apiUrl + '/auth/register/', user)
      .pipe(
        catchError(() => {
          return of(null);
        })
      );
  }

  refreshToken(token: string): Observable<{ access: string; }> {
    this._getApiUrl();

    return this.http.post<{ access: string; }>(this.apiUrl + `/token/refresh/`, { refresh: token });
  }

  checkLoginNotTaken(login: string): Observable<{ result: boolean } | null> {
    this._getApiUrl();

    return this.http.post<{ result: boolean }>(this.apiUrl + `/user/existsLogin/`, { login })
      .pipe(
        catchError(() => {
          return of(null);
        })
      );
  }

  forget(email: string) {
    this._getApiUrl();

    return this.http.post<{ result: boolean }>(this.apiUrl + '/auth/password/', { email })
      .pipe(
        catchError(() => {
          return of(null);
        })
      );
  }

  resetPassword(password1: string, password2: string, uid: string, token: string) {
    this._getApiUrl();

    return this.http.post(this.apiUrl + '/auth/password/confirm', {
      new_password1: password1,
      new_password2: password2,
      uid,
      token
    }).pipe(
      catchError(() => {
        return of(null);
      })
    );
  }
}
