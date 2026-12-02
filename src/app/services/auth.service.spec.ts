import { IIdentity } from '@app/models/IIdentity';
import { ApiService } from '@app/services/api.service';
import { getUser } from '@app/store';
import { refreshTokenSuccess, sessionExpired } from '@app/store/auth/auth.action';

import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of, throwError } from 'rxjs';

import { AuthService } from './auth.service';

function makeJwt(secondsFromNow: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + secondsFromNow }));
  return `header.${payload}.signature`;
}

describe('AuthService.checkAuth with a stored user', () => {
  let service: AuthService;
  let store: MockStore;
  let dispatch: ReturnType<typeof vi.spyOn>;
  const apiService = { refreshToken: vi.fn() };
  const oidc = {
    checkAuth: vi.fn(() => of({ isAuthenticated: false })),
    authorize: vi.fn(),
  };

  function setup(user: Partial<IIdentity> | null) {
    TestBed.configureTestingModule({
      providers: [
        provideMockStore(),
        { provide: ApiService, useValue: apiService },
        { provide: OidcSecurityService, useValue: oidc },
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
      ],
    });
    store = TestBed.inject(MockStore);
    store.overrideSelector(getUser, user);
    dispatch = vi.spyOn(store, 'dispatch');
    service = TestBed.inject(AuthService);
  }

  beforeEach(() => {
    apiService.refreshToken.mockReset();
    oidc.authorize.mockClear();
  });

  afterEach(() => service.cleanup());

  it('keeps a user with a valid access token, with no refresh', () => {
    setup({ token: makeJwt(300), tokenRefresh: makeJwt(86400) });
    service.checkAuth();
    expect(apiService.refreshToken).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('refreshes an expired access token when the refresh token is valid', () => {
    const tokenRefresh = makeJwt(86400);
    apiService.refreshToken.mockReturnValue(of({ access: 'new-access' }));
    setup({ token: makeJwt(-60), tokenRefresh });
    service.checkAuth();
    expect(apiService.refreshToken).toHaveBeenCalledWith(tokenRefresh);
    expect(dispatch).toHaveBeenCalledWith(refreshTokenSuccess({ token: 'new-access' }));
    expect(dispatch).not.toHaveBeenCalledWith(sessionExpired());
  });

  it('removes the user when the refresh fails', () => {
    apiService.refreshToken.mockReturnValue(throwError(() => ({ status: 401 })));
    setup({ token: makeJwt(-60), tokenRefresh: makeJwt(86400) });
    service.checkAuth();
    expect(dispatch).toHaveBeenCalledWith(sessionExpired());
  });

  it('removes the user, with no refresh call, when both tokens expired', () => {
    setup({ token: makeJwt(-60), tokenRefresh: makeJwt(-60) });
    service.checkAuth();
    expect(apiService.refreshToken).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(sessionExpired());
  });

  it('starts the silent login when no user is stored and the SSO has no session', () => {
    setup(null);
    service.checkAuth();
    expect(dispatch).not.toHaveBeenCalled();
    expect(oidc.authorize).toHaveBeenCalledWith(undefined, { customParams: { prompt: 'none' } });
  });
});
