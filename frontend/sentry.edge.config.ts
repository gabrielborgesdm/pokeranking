// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://e7e685e550342c5b405340dc46bf3dff@o1000498.ingest.us.sentry.io/4510776955764736",

  // Sentry 11 replaced sendDefaultPii with dataCollection. These keep the
  // previous behavior of sending user info (incl. cookies and headers).
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#dataCollection
  dataCollection: { userInfo: true, cookies: true, httpHeaders: true },

});