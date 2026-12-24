"use strict";
// EziPay sends members here after payment. This page proves nothing: the checkout page asks the server.
(() => {
  const next = new URL("/haiti-checkout/", location.origin);
  next.searchParams.set("return", location.pathname.includes("/success") ? "success" : "cancel");
  const tx = new URLSearchParams(location.search).get("transaction_id") || "";
  if (/^[A-Za-z0-9_-]{1,100}$/.test(tx)) next.searchParams.set("transaction_id", tx);
  location.replace(next.href);
})();
