/* MAISON LR : autorisation des notifications, dans l'application installée seulement */
(() => {
  const C = self.MLR_CONFIG || {};
  const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!installee || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  const DEMO = !C.SERVICE_PUSH || !C.VAPID_PUBLIQUE;
  // Réglages vides : la démonstration ne s'affiche que sur l'ordinateur d'essai, jamais chez un client.
  if (DEMO && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;

  const VU = DEMO ? 'mlr-notif-demo' : 'mlr-notif-vu';
  const lire = c => { try { return localStorage.getItem(c); } catch (e) { return null; } };
  const noter = (c, v) => { try { v === null ? localStorage.removeItem(c) : localStorage.setItem(c, v); } catch (e) { /* mode privé */ } };

  async function envoyer(corps) {
    if (!C.SERVICE_PUSH) return false; // démonstration : rien ne part
    try { // corps en texte simple : pas de pré-requête, ce qu'Apps Script exige
      const r = await fetch(C.SERVICE_PUSH, { method: 'POST', body: JSON.stringify(corps) });
      return (await r.json()).ok === true;
    } catch (e) { return false; }
  }
  const cle = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const appareil = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Autre';

  async function abonner() {
    if (DEMO) return false;
    const reg = await navigator.serviceWorker.ready;
    const abo = await reg.pushManager.getSubscription()
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle(C.VAPID_PUBLIQUE) });
    if (lire('mlr-notif-envoye') !== abo.endpoint && await envoyer({ action: 'abonner', abonnement: abo.toJSON(), appareil: appareil() }))
      noter('mlr-notif-envoye', abo.endpoint);
    return true;
  }
  async function desabonner() {
    noter('mlr-notif-coupe', '1');
    if (DEMO) return;
    const abo = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (!abo) return;
    await envoyer({ action: 'desabonner', endpoint: abo.endpoint });
    await abo.unsubscribe();
    noter('mlr-notif-envoye', null);
  }
  // Après une commande : rattache sa référence à ce téléphone, pour l'avis « commande prête ».
  async function lier() {
    if (DEMO || Notification.permission !== 'granted' || lire('mlr-notif-coupe')) return;
    let ref; try { ref = JSON.parse(lire('mlr-envoi') || 'null')?.ref; } catch (e) { return; }
    if (!ref || lire('mlr-notif-ref') === ref) return;
    const abo = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (abo && await envoyer({ action: 'lier', endpoint: abo.endpoint, reference: ref })) noter('mlr-notif-ref', ref);
  }

  let ecran = null;
  const fermer = () => { if (ecran) ecran.remove(); ecran = null; document.body.classList.remove('pwa-notif-ouvert'); };
  function ouvrir(html) {
    fermer();
    ecran = document.createElement('div');
    ecran.id = 'pwa-notif'; ecran.className = 'pwa';
    ecran.setAttribute('role', 'dialog'); ecran.setAttribute('aria-modal', 'true'); ecran.setAttribute('aria-labelledby', 'pwa-notif-t');
    ecran.innerHTML = '<div class="pwa-n-c"><img src="/logo-blanc.svg" alt="MAISON LR">' + html + '</div>'
      + (DEMO ? '<p class="pwa-demo">Démonstration : aucun envoi, rien n’est enregistré.</p>' : '');
    document.body.appendChild(ecran);
    document.body.classList.add('pwa-notif-ouvert');
    return ecran;
  }
  const $ = s => ecran.querySelector(s);

  function fin(titre, texte) {
    ouvrir('<h2 id="pwa-notif-t">' + titre + '</h2><p>' + texte + '</p><button type="button" class="pwa-n-go">Continuer</button>');
    $('.pwa-n-go').onclick = fermer;
  }

  async function autoriser() {
    noter('mlr-notif-coupe', null);
    // La demande doit partir du geste lui-même (exigence de l'iPhone) : rien avant.
    const reponse = await Notification.requestPermission();
    if (reponse === 'denied') return secours();
    if (reponse !== 'granted') return fermer();
    try { await abonner(); }
    catch (e) { return fin('Un instant', 'L’activation n’a pas abouti. Elle sera retentée à la prochaine ouverture.'); }
    fin('C’est activé', 'Vous pouvez désactiver les notifications à tout moment, en bas de la page d’accueil.');
  }

  function accueil() {
    ouvrir('<h2 id="pwa-notif-t">Recevez les nouveautés de MAISON LR et l’avis quand votre commande est prête.</h2>'
      + '<button type="button" class="pwa-n-go">Autoriser les notifications</button>'
      + '<button type="button" class="pwa-n-plus">Plus tard</button>');
    $('.pwa-n-go').onclick = autoriser;
    $('.pwa-n-plus').onclick = fermer;
  }

  function secours() {
    ouvrir('<h2 id="pwa-notif-t">Les notifications restent désactivées.</h2>'
      + '<form novalidate><label class="pwa-n-case"><input type="checkbox" name="ok"><span>Recevoir les nouveautés par e-mail (facultatif)</span></label>'
      + '<input type="email" name="email" autocomplete="email" inputmode="email" placeholder="Votre adresse e-mail" aria-label="Votre adresse e-mail">'
      + '<p class="pwa-n-petit">Désinscription possible à tout moment, sur simple demande à la boutique ou par le lien de chaque e-mail.</p>'
      + '<p class="pwa-n-err" role="alert"></p>'
      + '<button type="submit" class="pwa-n-go">Enregistrer</button></form>'
      + '<button type="button" class="pwa-n-plus">Non merci</button>');
    $('.pwa-n-plus').onclick = fermer;
    $('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, email = f.email.value.trim();
      if (!f.ok.checked) { $('.pwa-n-err').textContent = 'Cochez la case pour confirmer votre choix.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('.pwa-n-err').textContent = 'Vérifiez l’adresse e-mail.'; return; }
      if (DEMO) return fin('Démonstration', 'Rien n’a été enregistré ni envoyé.');
      if (await envoyer({ action: 'email', email, consentement: true })) fin('C’est noté', 'Merci. Vous pourrez vous désinscrire à tout moment.');
      else $('.pwa-n-err').textContent = 'L’enregistrement n’a pas abouti. Réessayez plus tard.';
    };
  }

  function reglages() {
    const p = Notification.permission;
    if (p === 'denied') return secours();
    if (p !== 'granted' || lire('mlr-notif-coupe')) return accueil();
    ouvrir('<h2 id="pwa-notif-t">Les notifications sont activées.</h2>'
      + '<button type="button" class="pwa-n-go">Désactiver les notifications</button>'
      + '<button type="button" class="pwa-n-plus">Fermer</button>');
    $('.pwa-n-go').onclick = async () => { await desabonner(); fin('Désactivé', 'Vous ne recevrez plus de notifications.'); };
    $('.pwa-n-plus').onclick = fermer;
  }

  function demarrer() {
    const pied = document.querySelector('footer');
    if (pied) {
      const b = document.createElement('button');
      b.type = 'button'; b.id = 'pwa-reglages'; b.textContent = 'Notifications'; b.onclick = reglages;
      pied.appendChild(b);
    }
    const p = Notification.permission;
    if (p === 'default' && !lire(VU)) { noter(VU, '1'); accueil(); }
    else if (p === 'granted' && !lire('mlr-notif-coupe')) abonner().then(lier).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) lier().catch(() => {}); });
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
