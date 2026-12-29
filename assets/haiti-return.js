"use strict";
// EziPay sends members here after payment. This page never says that a payment
// succeeded: only the app or the checkout page, after asking the server, can say that.
(() => {
  // Paid from the website, in this same browser: go back to the website page, which asks the server.
  // The app opens a private browser, so it never has this note.
  const ref = new URLSearchParams(location.search).get("transaction_id") || "";
  let web = false;
  try { web = !!localStorage.getItem("kx_order") && Date.now() - Number(localStorage.getItem("kx_order_at")) < 6 * 3600e3; } catch { /* private mode */ }
  if (web) {
    location.replace("/haiti-checkout/?return=" + document.body.dataset.result + (/^[A-Za-z0-9_-]{1,100}$/.test(ref) ? "&transaction_id=" + ref : ""));
    return;
  }
  const T = {
    en: ["Go back to the Koneksyon app", "We are checking your payment. The app will show you the result.", "You left the payment page. If you did not pay, nothing was charged.", "Open Koneksyon", "If the button does not work, open the Koneksyon app yourself."],
    fr: ["Retournez dans l\u2019application Koneksyon", "Nous vérifions votre paiement. L\u2019application vous montrera le résultat.", "Vous avez quitté la page de paiement. Si vous n\u2019avez pas payé, rien n\u2019a été débité.", "Ouvrir Koneksyon", "Si le bouton ne fonctionne pas, ouvrez vous-même l\u2019application Koneksyon."],
    ht: ["Retounen nan aplikasyon Koneksyon an", "N ap verifye peman ou. Aplikasyon an ap montre w rezilta a.", "Ou soti nan paj peman an. Si ou pa t peye, yo pa pran okenn lajan.", "Louvri Koneksyon", "Si bouton an pa mache, louvri aplikasyon Koneksyon an ou menm."],
    es: ["Vuelve a la aplicación Koneksyon", "Estamos comprobando tu pago. La aplicación te mostrará el resultado.", "Saliste de la página de pago. Si no pagaste, no se te cobró nada.", "Abrir Koneksyon", "Si el botón no funciona, abre tú mismo la aplicación Koneksyon."],
  };
  const lang = (navigator.languages || [navigator.language]).map((x) => (x || "").slice(0, 2)).find((x) => T[x]) || "en";
  const ok = document.body.dataset.result === "success", t = T[lang], $ = (id) => document.getElementById(id);
  document.documentElement.lang = lang;
  $("title").textContent = t[0]; $("text").textContent = t[ok ? 1 : 2]; $("open").textContent = t[3]; $("help").textContent = t[4];
  const tx = new URLSearchParams(location.search).get("transaction_id") || "";
  const link = "koneksyon://haiti-payment?result=" + (ok ? "success" : "cancel") + (/^[A-Za-z0-9_-]{1,100}$/.test(tx) ? "&transaction_id=" + tx : "");
  $("open").href = link;
  // Closes the in-app browser by itself where the phone allows it; the button is the fallback.
  addEventListener("load", () => setTimeout(() => { location.href = link; }, 100));
})();
