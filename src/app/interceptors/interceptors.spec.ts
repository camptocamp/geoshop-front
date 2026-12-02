import { interceptor as authInterceptor } from '@app/interceptors/authInterceptor';
import { interceptor as errorInterceptor } from '@app/interceptors/errorInterceptor';
import { publicRequest } from '@app/interceptors/publicRequest';
import { getToken } from '@app/store';

import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';

describe('auth and error interceptors', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let store: MockStore;
  const router = { navigate: vi.fn() };

  beforeEach(() => {
    router.navigate.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        provideMockStore(),
        { provide: Router, useValue: router },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    store = TestBed.inject(MockStore);
    store.overrideSelector(getToken, 'stored-token');
  });

  afterEach(() => httpTesting.verify());

  it('adds the Authorization header to a normal request', () => {
    http.get('/api/order/').subscribe();
    const req = httpTesting.expectOne('/api/order/');
    expect(req.request.headers.get('Authorization')).toBe('Bearer stored-token');
    req.flush({});
  });

  it('sends a public request without the Authorization header', () => {
    http.get('/api/product/', publicRequest()).subscribe();
    const req = httpTesting.expectOne('/api/product/');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('redirects to the login page on a 401 for a normal request', () => {
    http.get('/api/order/').subscribe({ error: () => undefined });
    httpTesting.expectOne('/api/order/').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('also redirects to the login page on a 401 for a public request', () => {
    http.get('/api/product/', publicRequest()).subscribe({ error: () => undefined });
    httpTesting.expectOne('/api/product/').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});
