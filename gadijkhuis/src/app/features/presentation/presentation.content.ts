import { Localized } from '../../core/models/content/content';

/** UI chrome for the presentation feature. Slide text itself comes from the JSON file. */
export class PresentationContent {
  // presenter: login
  static readonly login_title: Localized = { default: 'Start presentation', nl: 'Start presentatie' };
  static readonly login_body: Localized = {
    default: 'Enter the 6-digit code from your authenticator app.',
    nl: 'Vul de 6-cijferige code uit je authenticator-app in.',
  };
  static readonly login_submit: Localized = { default: 'Start', nl: 'Start' };
  static readonly login_invalid: Localized = { default: 'That code is not correct. Try the next one.', nl: 'Die code klopt niet. Probeer de volgende.' };
  static readonly login_unavailable: Localized = {
    default: 'Login is not available. Check the server settings and your connection.',
    nl: 'Inloggen is niet beschikbaar. Controleer de serverinstellingen en je verbinding.',
  };

  // presenter: screen
  static readonly scan_to_join: Localized = { default: 'Scan to join', nl: 'Scan om mee te doen' };
  static readonly join_code: Localized = { default: 'Or go to', nl: 'Of ga naar' };
  static readonly participants: Localized = { default: 'participants', nl: 'deelnemers' };
  static readonly voting_open: Localized = { default: 'Voting open', nl: 'Stemmen open' };
  static readonly voting_closed: Localized = { default: 'Voting closed', nl: 'Stemmen gesloten' };
  static readonly session_ended: Localized = { default: 'Session ended. All data deleted.', nl: 'Sessie beëindigd. Alle data verwijderd.' };

  // presenter: controls
  static readonly ctrl_prev: Localized = { default: 'Back', nl: 'Terug' };
  static readonly ctrl_next: Localized = { default: 'Next', nl: 'Volgende' };
  static readonly ctrl_open: Localized = { default: 'Open voting', nl: 'Open stemmen' };
  static readonly ctrl_close: Localized = { default: 'Close voting', nl: 'Sluit stemmen' };
  static readonly ctrl_reveal: Localized = { default: 'Reveal answer', nl: 'Toon antwoord' };
  static readonly ctrl_end: Localized = { default: 'End session', nl: 'Beëindig sessie' };
  static readonly ctrl_notes: Localized = { default: 'Notes', nl: 'Notities' };
  static readonly ctrl_logout: Localized = { default: 'Log out', nl: 'Uitloggen' };
  static readonly ctrl_end_confirm: Localized = {
    default: 'End the session and delete all votes and nicknames?',
    nl: 'Sessie beëindigen en alle stemmen en bijnamen verwijderen?',
  };

  // notes window
  static readonly notes_waiting: Localized = {
    default: 'Waiting for the slides window. Open the slides in this browser (press N there).',
    nl: 'Wachten op het slidevenster. Open de slides in deze browser (druk daar op N).',
  };
  static readonly notes_none: Localized = { default: 'No notes for this slide.', nl: 'Geen notities bij deze slide.' };
  static readonly notes_next: Localized = { default: 'Next', nl: 'Volgende' };
  static readonly notes_last: Localized = { default: 'End of the presentation', nl: 'Einde van de presentatie' };

  // phone
  static readonly nickname_label: Localized = { default: 'Choose a nickname', nl: 'Kies een bijnaam' };
  static readonly nickname_hint: Localized = {
    default: 'No account, no email. Everything is deleted when the session ends.',
    nl: 'Geen account, geen e-mail. Alles wordt verwijderd als de sessie eindigt.',
  };
  static readonly join: Localized = { default: 'Join', nl: 'Meedoen' };
  static readonly waiting: Localized = { default: 'Waiting for the next question…', nl: 'Wachten op de volgende vraag…' };
  static readonly waiting_start: Localized = { default: 'The presentation will start soon', nl: 'De presentatie begint zo' };
  static readonly vote_received: Localized = { default: 'Vote received. Wait for the result.', nl: 'Stem ontvangen. Wacht op de uitslag.' };
  static readonly missed: Localized = { default: 'You did not vote on this one', nl: 'Je hebt hier niet gestemd' };
  static readonly correct: Localized = { default: 'Correct!', nl: 'Goed!' };
  static readonly wrong: Localized = { default: 'Wrong', nl: 'Fout' };
  static readonly ended_title: Localized = { default: 'Thanks for joining!', nl: 'Bedankt voor het meedoen!' };
  static readonly ended_body: Localized = {
    default: 'The session has ended and your nickname and votes have been deleted.',
    nl: 'De sessie is afgelopen en je bijnaam en stemmen zijn verwijderd.',
  };
  static readonly unconfigured: Localized = { default: 'Live voting is not set up yet.', nl: 'Live stemmen is nog niet ingesteld.' };
  static readonly failed: Localized = { default: 'Could not connect. Check your connection and reload the page.', nl: 'Verbinden mislukt. Controleer je verbinding en laad de pagina opnieuw.' };

  // both
  static readonly connected: Localized = { default: 'Connected', nl: 'Verbonden' };
  static readonly reconnecting: Localized = { default: 'Reconnecting…', nl: 'Opnieuw verbinden…' };
  static readonly offline: Localized = { default: 'Offline', nl: 'Offline' };
}
