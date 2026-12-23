// "Taste the Country": the answer options. Loaded by phones AND the host.
// The correct answers are NOT here; they live in food-host.js, which only the host loads.
// Options are listed alphabetically and shuffled again every time a dish is shown.
(function () {
  'use strict';
  const OPTIONS = {
    1: ['France', 'Laos', 'Senegal', 'Vietnam'],
    2: ['China', 'Japan', 'South Korea', 'Taiwan'],
    3: ['Indonesia', 'Philippines', 'Puerto Rico', 'Spain'],
    4: ['Cambodia', 'Laos', 'Thailand', 'Vietnam'],
    5: ['Bangladesh', 'India', 'Iran', 'Pakistan'],
    6: ['Colombia', 'Ecuador', 'Mexico', 'Peru'],
    7: ['Angola', 'Brazil', 'Mozambique', 'Portugal'],
    8: ['Argentina', 'Austria', 'Germany', 'Mexico'],
    9: ['Colombia', 'El Salvador', 'Mexico', 'Venezuela'],
    10: ['Aruba', 'Curaçao', 'Jamaica', 'Suriname'],
    11: ['Ghana', 'Nigeria', 'Senegal', 'Sierra Leone'],
    12: ['Austria', 'Czech Republic', 'Hungary', 'Romania', 'Slovakia'],
    13: ['Belgium', 'France', 'Luxembourg', 'Netherlands'],
    14: ['Greece', 'Italy', 'Portugal', 'Spain'],
    15: ['Bulgaria', 'Greece', 'Italy', 'Lebanon'],
    16: ['Belgium', 'Germany', 'Luxembourg', 'Netherlands'],
    17: ['France', 'Italy', 'Portugal', 'Spain'],
    18: ['Bulgaria', 'Cyprus', 'Egypt', 'Turkey'],
    19: ['Albania', 'Argentina', 'Bulgaria', 'Tunisia']
  };
  window.FOOD = { NAME: 'Taste the Country', OPTIONS, ANSWER_MS: 60 * 1000 };
})();
