/* MAISON LR : installation de l'application */
(() => {
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(r => { r.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {}));

  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const integre = (ios || android) && /Instagram|FBAN|FBAV|Snapchat|TikTok|musical_ly|BytedanceWebview|Line\//.test(ua);
  const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const CLE = 'mlr-pwa-non', SEPT_JOURS = 7 * 864e5;
  const masquee = () => { try { return Date.now() - Number(localStorage.getItem(CLE) || 0) < SEPT_JOURS; } catch (e) { return false; } };

  // Navigateur interne (Snapchat, Instagram, Facebook) : on propose d'en sortir.
  const NAV = ios ? 'Safari' : 'Chrome';
  const LIBELLE = 'Ouvrir dans ' + NAV;
  // Jamais les paramètres ni l'ancre de l'adresse : rien de personnel ne doit être recopié.
  const LIEN = () => location.origin + location.pathname;
  const POINTS = '<svg width="30" height="30" viewBox="0 0 30 30" fill="#141311" role="img" aria-label="Trois points"><circle cx="6" cy="15" r="3"/><circle cx="15" cy="15" r="3"/><circle cx="24" cy="15" r="3"/></svg>';
  const SORTIE = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#141311" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 6H5v19h19v-8M18 4h8v8M26 4 14 16"/></svg>';

  let invite = null, bouton = null, fiche = null, finie = false;

  function sortir() {
    if (ios) { ouvrirFiche(); return; } // aucun moyen fiable de forcer Safari
    // Android : Chrome directement ; si la page est toujours là un instant après, la fiche.
    let parti = false;
    const vu = () => { if (document.hidden) parti = true; };
    document.addEventListener('visibilitychange', vu);
    setTimeout(() => { document.removeEventListener('visibilitychange', vu); if (!parti && !document.hidden) ouvrirFiche(); }, 1200);
    location.href = 'intent://' + location.host + location.pathname + '#Intent;scheme=' + location.protocol.slice(0, -1) + ';package=com.android.chrome;end';
  }

  const retirer = () => { if (bouton) bouton.remove(); bouton = null; document.body.classList.remove('pwa-place'); };
  const fermer = () => { if (fiche) fiche.remove(); fiche = null; document.body.classList.remove('pwa-aide'); };
  const el = (tag, attrs, html) => { const n = document.createElement(tag); Object.assign(n, attrs); if (html) n.innerHTML = html; return n; };

  const TEL = '<svg width="20" height="24" viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="1" width="16" height="22" rx="3"/><path d="M10 6v9M6.5 11.5 10 15l3.5-3.5M8 19h4"/></svg>';
  const PARTAGE = '<svg width="30" height="34" viewBox="0 0 30 34" fill="none" stroke="#141311" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Icône Partager"><path d="M9 13H5v19h20V13h-4"/><path d="M15 22V3"/><path d="M8.500 9 15 2.500 21.500 9"/></svg>';
  const PLUS = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#141311" stroke-width="2.4" stroke-linecap="round" role="img" aria-label="Icône Sur l’écran d’accueil"><rect x="3" y="3" width="24" height="24" rx="6"/><path d="M15 9v12M9 15h12"/></svg>';
  const FLECHE = '<svg class="pwa-fleche" width="44" height="54" viewBox="0 0 44 54" fill="#f1ece2" aria-hidden="true"><path d="M16 0h12v30h14L22 54 2 30h14z"/></svg>';

  function ouvrirFiche() {
    fermer();
    const autre = /CriOS|FxiOS|EdgiOS/.test(ua);
    const ipad = ios && !/iPhone|iPod/.test(ua);
    const version = Number((ua.match(/Version\/(\d+)/) || [])[1] || 0);
    const enHaut = integre || autre || ipad;
    const recent = !enHaut && version >= 26;
    let corps;
    if (integre) {
      corps = '<h2 id="pwa-titre">Ouvrir dans ' + NAV + ' en 2\u00a0gestes</h2><ol>'
        + '<li><span class="pwa-ico">' + POINTS + '</span><span><b>1. Touchez les trois points</b><small>Le plus souvent en haut à droite de l’écran.</small></span></li>'
        + '<li><span class="pwa-ico">' + SORTIE + '</span><span><b>2. «\u00a0Ouvrir dans le navigateur\u00a0»</b><small>Le libellé peut être « Ouvrir dans ' + NAV + ' ».</small></span></li></ol>'
        + '<p class="pwa-txt">Sinon, copiez le lien et collez-le dans ' + NAV + '.</p>'
        + '<button type="button" class="pwa-copie">Copier le lien</button>';
    } else {
      const ou = enHaut ? 'En haut de l’écran, près de l’adresse.'
        : recent ? 'En bas de l’écran. Si vous ne le voyez pas, touchez d’abord « … ».'
          : 'Dans la barre de Safari, en bas de l’écran.';
      corps = '<h2 id="pwa-titre">Installer en 2 gestes</h2><ol>'
        + '<li><span class="pwa-ico">' + PARTAGE + '</span><span><b>1. Touchez « Partager »</b><small>' + ou + '</small></span></li>'
        + '<li><span class="pwa-ico">' + PLUS + '</span><span><b>2. « Sur l’écran d’accueil »</b><small>Faites défiler la liste si besoin, puis touchez « Ajouter ».</small></span></li></ol>';
    }
    fiche = el('div', { id: 'pwa-fiche', className: 'pwa' + (enHaut ? ' haut' : '') });
    fiche.setAttribute('role', 'dialog'); fiche.setAttribute('aria-modal', 'true'); fiche.setAttribute('aria-labelledby', 'pwa-titre');
    fiche.innerHTML = '<div class="pwa-carte"><button type="button" class="pwa-x" aria-label="Fermer">×</button>' + corps + '</div>' + FLECHE;
    if (recent) fiche.querySelector('.pwa-fleche').classList.add('droite');
    fiche.addEventListener('click', e => {
      if (e.target === fiche || e.target.closest('.pwa-x') || e.target.closest('.pwa-fleche')) fermer();
      const c = e.target.closest('.pwa-copie');
      if (c) {
        // Sans presse-papiers (certaines applications le refusent), le lien est écrit sur le bouton.
        const montre = () => { c.textContent = LIEN(); c.style.userSelect = c.style.webkitUserSelect = 'text'; };
        try { navigator.clipboard.writeText(LIEN()).then(() => { c.textContent = 'Lien copié'; }, montre); } catch (x) { montre(); }
      }
    });
    document.body.appendChild(fiche);
    document.body.classList.add('pwa-aide');
    fiche.querySelector('.pwa-x').focus({ preventScroll: true });
  }

  async function installer() {
    if (integre) { sortir(); return; }
    if (!invite) { ouvrirFiche(); return; }
    const i = invite; invite = null;
    i.prompt();
    try { await i.userChoice; } catch (e) { /* rien */ }
    retirer(); // refus : le navigateur redonnera l'invitation à une prochaine visite
  }

  function montrer() {
    if (bouton || finie || installee() || !(invite || ios || integre)) return;
    const entete = document.getElementById('scene') && document.querySelector('#scene > header');
    if (entete) {
      // Page « Essaie ta tenue » : pas de barre en bas, elle couvrirait la commande.
      bouton = el('button', { id: 'pwa-mini', type: 'button', className: 'pwa', innerHTML: integre ? 'Ouvrir<span> dans</span> ' + NAV : 'Installer<span> l’appli</span>' });
      entete.classList.add('pwa-entete');
      if (integre) entete.classList.add('pwa-sortie');
      bouton.setAttribute('aria-label', integre ? LIBELLE : 'Installer l’application');
      bouton.onclick = installer;
      entete.insertBefore(bouton, entete.querySelector('#rev'));
      return;
    }
    if (masquee()) return;
    bouton = el('div', { id: 'pwa-bar', className: 'pwa' },
      '<button type="button" class="pwa-go">' + (integre ? SORTIE.replace('#141311', 'currentColor') : TEL) + '<span>' + (integre ? LIBELLE : 'Installer l’application') + '</span></button><button type="button" class="pwa-non" aria-label="Masquer pendant 7 jours">×</button>');
    bouton.querySelector('.pwa-go').onclick = installer;
    bouton.querySelector('.pwa-non').onclick = () => { try { localStorage.setItem(CLE, String(Date.now())); } catch (e) { /* mode privé */ } retirer(); };
    if (integre) bouton.classList.add('sortie');
    document.body.appendChild(bouton);
    document.body.classList.add('pwa-place');
  }

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; montrer(); });
  addEventListener('appinstalled', () => { finie = true; invite = null; retirer(); fermer(); });
  matchMedia('(display-mode: standalone)').addEventListener?.('change', () => { if (installee()) { retirer(); fermer(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', montrer); else montrer();
})();
