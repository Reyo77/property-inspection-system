// Plain-language policy text. The business owner should review it before launch.
export type Section = { h: string; p: string[] };
export type Doc = { title: string; updated: string; intro: string; sections: Section[] };

const UPDATED = '2026-12-03';

export const privacy: Record<'en' | 'fr', Doc> = {
  en: {
    title: 'Privacy policy',
    updated: 'Last updated: ' + UPDATED,
    intro: 'B. Chanda Realty Inc ("we") uses this website to record the condition of an apartment when a tenant moves in. This page explains what we collect, why, where it is kept and how to reach us.',
    sections: [
      { h: 'What we collect', p: [
        'Your name, email address and the apartment address.',
        'Your answers about each appliance and any comments.',
        'Photos and videos you upload or record, including the walkthrough video of the apartment.',
        'The signature you draw on the screen, and the date and time you submit.',
        'Limited technical information needed to run and protect the service, such as the type of request. We do not use advertising or tracking tools.',
      ] },
      { h: 'Why we collect it', p: [
        'To create a dated record of the apartment’s condition at move-in that both you and the landlord can rely on, to send you a signed copy, and to handle repairs or questions about the condition later.',
      ] },
      { h: 'Where it is kept', p: [
        'Your inspection, files and signed form are stored privately in the company’s Google account (Google Drive and Google Sheets). Emails are sent with Gmail.',
        'The website is delivered by Cloudflare and the server runs on Render. Your information passes through these services to reach our Google account; files are not made public.',
      ] },
      { h: 'Who can see it', p: [
        'Authorized staff of B. Chanda Realty Inc and the landlord of your apartment. You receive a copy of your signed form. We do not sell or rent your information.',
      ] },
      { h: 'How long we keep it', p: [
        'For the length of your tenancy and afterwards for as long as needed for record-keeping or to settle a dispute about the apartment’s condition. After that it is deleted.',
      ] },
      { h: 'Your choices', p: [
        'You can ask to see or correct your information, or ask questions about this policy, by contacting us at b.chandarealtyinc@hotmail.com or (438) 255 2075.',
        'The site stores only your language choice in your browser. The private staff area uses a secure sign-in cookie.',
      ] },
    ],
  },
  fr: {
    title: 'Politique de confidentialité',
    updated: 'Dernière mise à jour : ' + UPDATED,
    intro: 'B. Chanda Realty Inc (« nous ») utilise ce site pour consigner l’état d’un appartement à l’emménagement d’un locataire. Cette page explique ce que nous recueillons, pourquoi, où c’est conservé et comment nous joindre.',
    sections: [
      { h: 'Ce que nous recueillons', p: [
        'Votre nom, votre adresse courriel et l’adresse de l’appartement.',
        'Vos réponses sur chaque appareil et vos commentaires.',
        'Les photos et vidéos que vous téléversez ou filmez, y compris la vidéo de visite de l’appartement.',
        'La signature que vous dessinez à l’écran, ainsi que la date et l’heure de l’envoi.',
        'Des renseignements techniques limités nécessaires au fonctionnement et à la protection du service, comme le type de requête. Nous n’utilisons aucun outil publicitaire ni de suivi.',
      ] },
      { h: 'Pourquoi nous les recueillons', p: [
        'Pour créer un constat daté de l’état de l’appartement à l’emménagement, sur lequel vous et le propriétaire pouvez vous appuyer, vous en envoyer une copie signée et traiter plus tard les réparations ou questions sur cet état.',
      ] },
      { h: 'Où ils sont conservés', p: [
        'Votre inspection, vos fichiers et le formulaire signé sont conservés de façon privée dans le compte Google de l’entreprise (Google Drive et Google Sheets). Les courriels sont envoyés avec Gmail.',
        'Le site est diffusé par Cloudflare et le serveur fonctionne sur Render. Vos renseignements transitent par ces services jusqu’à notre compte Google; les fichiers ne sont jamais rendus publics.',
      ] },
      { h: 'Qui peut les consulter', p: [
        'Le personnel autorisé de B. Chanda Realty Inc et le propriétaire de votre appartement. Vous recevez une copie de votre formulaire signé. Nous ne vendons ni ne louons vos renseignements.',
      ] },
      { h: 'Durée de conservation', p: [
        'Pendant votre bail, puis aussi longtemps que nécessaire pour la tenue des dossiers ou pour régler un différend sur l’état de l’appartement. Ils sont ensuite supprimés.',
      ] },
      { h: 'Vos choix', p: [
        'Vous pouvez demander à consulter ou à corriger vos renseignements, ou poser des questions sur cette politique, en nous écrivant à b.chandarealtyinc@hotmail.com ou au (438) 255 2075.',
        'Le site ne conserve dans votre navigateur que votre choix de langue. L’espace réservé au personnel utilise un témoin de connexion sécurisé.',
      ] },
    ],
  },
};

export const terms: Record<'en' | 'fr', Doc> = {
  en: {
    title: 'Terms of use',
    updated: 'Last updated: ' + UPDATED,
    intro: 'These terms apply when you use this website to complete a move-in inspection for B. Chanda Realty Inc.',
    sections: [
      { h: 'Use of the form', p: ['Use your personal link only for your own apartment. Do not share it. Upload only photos and videos of the apartment.'] },
      { h: 'Accuracy', p: ['Describe the condition honestly and as completely as you can. Your answers, files and signature form the move-in record for your apartment.'] },
      { h: 'Your signature', p: ['Drawing your signature and submitting confirms that the form reflects the apartment’s condition as you saw it. The record also keeps your email, the date and time, and the walkthrough video.'] },
      { h: 'Availability', p: ['We aim to keep the site available but cannot guarantee it at all times. If it is unavailable, contact us and we will help you complete the inspection.'] },
      { h: 'Contact', p: ['Questions: b.chandarealtyinc@hotmail.com, (438) 255 2075 or (514) 379 1739.'] },
    ],
  },
  fr: {
    title: 'Conditions d’utilisation',
    updated: 'Dernière mise à jour : ' + UPDATED,
    intro: 'Ces conditions s’appliquent lorsque vous utilisez ce site pour remplir une inspection d’emménagement pour B. Chanda Realty Inc.',
    sections: [
      { h: 'Utilisation du formulaire', p: ['Utilisez votre lien personnel uniquement pour votre propre appartement et ne le partagez pas. Ne téléversez que des photos et vidéos de l’appartement.'] },
      { h: 'Exactitude', p: ['Décrivez l’état honnêtement et le plus complètement possible. Vos réponses, fichiers et signature constituent le constat d’emménagement de votre appartement.'] },
      { h: 'Votre signature', p: ['Dessiner votre signature et envoyer le formulaire confirme qu’il reflète l’état de l’appartement tel que vous l’avez constaté. Le dossier conserve aussi votre courriel, la date et l’heure, ainsi que la vidéo de visite.'] },
      { h: 'Disponibilité', p: ['Nous visons à garder le site disponible, sans pouvoir le garantir en tout temps. S’il est indisponible, contactez-nous et nous vous aiderons à faire l’inspection.'] },
      { h: 'Contact', p: ['Questions : b.chandarealtyinc@hotmail.com, (438) 255 2075 ou (514) 379 1739.'] },
    ],
  },
};
