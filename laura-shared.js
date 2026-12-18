// "All about that Laura": the questions. Loaded by phones AND the host.
// The correct answers are NOT here; they live in laura-host.js, which only the host loads.
(function () {
  'use strict';
  const QUESTIONS = [
    { type: 'choice',
      text: 'What famous TV show aired on my birthday (January 10, 1999)?',
      options: ['The Sopranos', 'Family Guy', 'Sex and the City', 'Friends'] },
    { type: 'number',
      text: 'On the 27th of August of 2020, Hurricane Laura hit Louisiana. The winds reached how many km/h?',
      unit: 'km/h' },
    { type: 'text',
      text: 'The name Laura is based on the Latin name of a plant. What plant is that?' },
    { type: 'choice',
      text: 'The name Laura comes from the Latin word "laurus". What did this word symbolise in ancient Greece and Rome?',
      options: ['Victory', 'Light', 'Gold', 'Wisdom'] },
    { type: 'song',
      text: 'Name a song about Laura. Name the song name and the Artist.' }
  ];
  window.LAURA = { NAME: 'All about that Laura', QUESTIONS, TOTAL: QUESTIONS.length, ANSWER_MS: 60 * 1000 };
})();
