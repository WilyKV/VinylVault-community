# Guide d'optimisation PWA - VinylVault

## 📱 Icônes PWA

### Tailles requises

Créez les icônes suivantes dans `frontend/public/` :

1. **pwa-64x64.png** (64×64) - Petite icône
2. **pwa-192x192.png** (192×192) - Icône standard Android
3. **pwa-512x512.png** (512×512) - Icône haute résolution + maskable
4. **apple-touch-icon.png** (180×180) - Icône iOS
5. **icon.svg** - Icône vectorielle (optionnel)

### Génération automatique des icônes

Utilisez un outil comme **PWA Asset Generator** :

```bash
npx pwa-asset-generator logo.svg public -i pwa_index.html -m manifest.json
```

Ou utilisez un service en ligne :
- https://www.pwabuilder.com/imageGenerator
- https://realfavicongenerator.net/

### Critères de design

- **Maskable icons** : Ajoutez 20% de padding pour éviter le rognage sur Android
- **Couleurs** : Utilisez des couleurs contrastées pour la visibilité
- **Simplicité** : Gardez le design simple et reconnaissable à petite taille

## 📸 Screenshots

Créez 2 screenshots dans `frontend/public/` :

1. **screenshot-1.png** (540×720) - Format portrait (mobile)
2. **screenshot-2.png** (1280×720) - Format paysage (desktop)

Ces screenshots apparaissent dans la popup d'installation sur Chrome/Edge.

## 🎨 Splash Screens iOS

Pour iOS, créez un fichier `public/apple-splash.html` ou utilisez des meta tags :

```html
<!-- Dans index.html -->
<link rel="apple-touch-startup-image" href="/apple-splash-2048-2732.png" media="(device-width: 1024px) and (device-height: 1366px)">
<link rel="apple-touch-startup-image" href="/apple-splash-1668-2388.png" media="(device-width: 834px) and (device-height: 1194px)">
<!-- etc. -->
```

Générez-les avec : https://appsco.pe/developer/splash-screens

## 🔧 Configuration vite.config.ts

La configuration PWA est déjà optimisée avec :

- **registerType: 'autoUpdate'** - Mise à jour automatique
- **Cache strategies** :
  - API calls : NetworkFirst (réseau d'abord, fallback cache)
  - Images : CacheFirst (cache d'abord)
  - Fonts : CacheFirst (cache longue durée)
  - CSS/JS : StaleWhileRevalidate (cache + refresh en arrière-plan)

## 🧪 Test PWA

### Desktop (Chrome/Edge)

1. Ouvrez DevTools → Application → Manifest
2. Vérifiez que le manifest est valide
3. Testez l'installation : clic droit → "Installer VinylVault"
4. Testez le Service Worker : Application → Service Workers

### Mobile

**Android :**
1. Ouvrez Chrome sur Android
2. Menu → "Installer l'application"
3. Testez le mode hors ligne (activer le mode avion)

**iOS :**
1. Ouvrez Safari sur iOS
2. Bouton Partager → "Sur l'écran d'accueil"
3. Note : Les Service Workers sont limités sur iOS

### Lighthouse Audit

```bash
npm run build
npx serve -s dist
```

Puis dans Chrome DevTools → Lighthouse → Catégorie "Progressive Web App"

**Objectif :** Score > 90

## 📊 Métriques PWA

### Performance attendue

- **First Contentful Paint** : < 1.8s
- **Time to Interactive** : < 3.9s
- **Speed Index** : < 3.4s
- **Largest Contentful Paint** : < 2.5s

### Cache

- **Images Discogs** : 90 jours (500 entrées max)
- **API** : 24 heures (100 entrées max)
- **Fonts** : 1 an (30 entrées max)
- **Static resources** : 7 jours (50 entrées max)

## 🔄 Mise à jour de l'app

Le hook `usePWA()` gère automatiquement :

1. **Détection de mise à jour** : Notification automatique
2. **Installation** : Bannière d'installation si éligible
3. **Offline indicator** : Affichage du statut de connexion

## ✅ Checklist de déploiement

- [ ] Toutes les icônes générées (64, 192, 512, 180)
- [ ] Screenshots créés (portrait + paysage)
- [ ] Manifest testé dans Chrome DevTools
- [ ] Service Worker enregistré correctement
- [ ] Test mode offline fonctionnel
- [ ] Score Lighthouse PWA > 90
- [ ] Test installation sur Android
- [ ] Test installation sur iOS (Safari)
- [ ] Page offline.html accessible
- [ ] Cache strategies testées
- [ ] Mise à jour automatique testée

## 🐛 Debugging

### Service Worker ne s'enregistre pas

1. Vérifiez que vous êtes en HTTPS (ou localhost)
2. Videz le cache : DevTools → Application → Clear storage
3. Vérifiez la console pour les erreurs

### Cache ne fonctionne pas

1. Vérifiez les patterns dans workbox.runtimeCaching
2. Testez en mode Network throttling (Slow 3G)
3. Vérifiez Cache Storage dans DevTools

### L'app ne s'installe pas

1. Vérifiez que le manifest est valide
2. Vérifiez que toutes les icônes existent
3. Vérifiez que start_url est accessible
4. Sur iOS : utilisez Safari (pas Chrome)

## 📚 Ressources

- [PWA Builder](https://www.pwabuilder.com/)
- [Workbox Documentation](https://developers.google.com/web/tools/workbox)
- [Web.dev PWA](https://web.dev/progressive-web-apps/)
- [MDN Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
