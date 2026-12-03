import type { en } from './en';

export const fr: typeof en = {
  nav: { home: 'Accueil', privacy: 'Confidentialité', terms: 'Conditions', contact: 'Contact', language: 'English' },
  home: {
    title: 'Inspection d’emménagement',
    lead: 'Consignez l’état de votre appartement à l’emménagement : appareils, vidéo de visite et signature. Comptez environ 10 minutes sur votre téléphone.',
    how: 'Comment ça marche',
    steps: [
      'Ouvrez le lien personnel que B. Chanda Realty vous a envoyé par courriel ou message.',
      'Vérifiez chaque appareil, ajoutez des photos si quelque chose doit être réparé et filmez une courte vidéo de visite.',
      'Signez à l’écran. Vous recevez le formulaire signé par courriel.',
    ],
    noLink: 'Pas encore de lien ? Contactez-nous et nous vous en enverrons un.',
  },
  footer: { rights: 'Tous droits réservés.', privacy: 'Politique de confidentialité', terms: 'Conditions d’utilisation' },
  contact: {
    title: 'Contact',
    lead: 'Des questions sur votre inspection ou vos renseignements personnels ? Écrivez-nous ou appelez-nous.',
    offices: 'Bureaux', phone: 'Téléphone', email: 'Courriel',
  },
  notFound: { title: 'Page introuvable', back: 'Retour à l’accueil' },
};
