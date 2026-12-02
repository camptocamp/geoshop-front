import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Marks a request to an endpoint that needs no login.
 * The request is sent without the Authorization header, so an expired token cannot make it fail.
 */
export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);

export const publicRequest = () => ({ context: new HttpContext().set(PUBLIC_REQUEST, true) });
