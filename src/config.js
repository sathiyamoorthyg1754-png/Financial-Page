// Business details shown on the Account page.
export const APP_USER = {
  role: 'Owner',
  businessName: 'My Business',
}

// Google accounts allowed to sign in (lower or upper case is fine).
// Leave empty to let any Google account in. For a single-owner app, put the
// owner's Gmail here, e.g. ['owner@gmail.com'].
// Note: this check runs in the browser. Real data protection comes from the
// backend / Firebase security rules once real data is stored.
export const ALLOWED_EMAILS = []
