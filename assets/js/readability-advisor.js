/**
 * Readability Advisor — client-side section-by-section readability analysis widget.
 * Provides Flesch-Kincaid grade level, sentence complexity, jargon density,
 * and per-section difficulty verdicts with actionable reading guidance.
 */
(function () {
  'use strict';

  // --- Text analysis helpers ---

  function countSyllables(word) {
    word = word.toLowerCase().replace(/[^a-z]/g, '');
    if (!word) return 0;
    if (word.length <= 3) return 1;
    word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
    word = word.replace(/^y/, '');
    var m = word.match(/[aeiouy]{1,2}/g);
    return m ? m.length : 1;
  }

  function sentences(text) {
    return text.split(/[.!?]+/).filter(function (s) { return s.trim().length > 0; });
  }

  function words(text) {
    return text.split(/\s+/).filter(function (w) { return w.replace(/[^a-zA-Z]/g, '').length > 0; });
  }

  function fleschKincaidGrade(text) {
    var s = sentences(text);
    var w = words(text);
    if (s.length === 0 || w.length === 0) return 0;
    var totalSyllables = 0;
    for (var i = 0; i < w.length; i++) totalSyllables += countSyllables(w[i]);
    return 0.39 * (w.length / s.length) + 11.8 * (totalSyllables / w.length) - 15.59;
  }

  function avgSentenceLength(text) {
    var s = sentences(text);
    var w = words(text);
    return s.length > 0 ? w.length / s.length : 0;
  }

  // Common academic/philosophy jargon
  var JARGON = [
    'panpsychism', 'substrate', 'axiom', 'ontological', 'epistemological',
    'phenomenal', 'qualia', 'dualism', 'monism', 'materialism', 'functionalism',
    'falsifiable', 'demarcation', 'chauvinism', 'formalism', 'constitutive',
    'self-verifying', 'unfalsifiable', 'componential', 'differentiations',
    'integrated', 'registration', 'correlate', 'continuum', 'advaita',
    'vedanta', 'explanatory', 'framework', 'substrate-independent'
  ];

  function jargonDensity(text) {
    var w = words(text);
    if (w.length === 0) return 0;
    var count = 0;
    var lower = text.toLowerCase();
    for (var i = 0; i < JARGON.length; i++) {
      var re = new RegExp('\\b' + JARGON[i].replace(/-/g, '[- ]?') + '\\b', 'gi');
      var matches = lower.match(re);
      if (matches) count += matches.length;
    }
    return count / w.length;
  }

  function verdict(grade, jargon) {
    if (grade >= 16 || jargon >= 0.06) return { label: 'Advanced', color: '#e74c3c', icon: '🔴' };
    if (grade >= 13 || jargon >= 0.04) return { label: 'Graduate', color: '#e67e22', icon: '🟠' };
    if (grade >= 10 || jargon >= 0.02) return { label: 'Undergraduate', color: '#f1c40f', icon: '🟡' };
    return { label: 'Accessible', color: '#27ae60', icon: '🟢' };
  }

  function guidanceFor(v) {
    switch (v.label) {
      case 'Advanced': return 'Dense academic writing. Take notes, re-read slowly.';
      case 'Graduate': return 'Graduate-level. Background in philosophy helps.';
      case 'Undergraduate': return 'Moderate complexity. Most readers can follow.';
      default: return 'Clear and accessible to general readers.';
    }
  }

  // --- DOM ---

  function extractSections() {
    var content = document.querySelector('.markdown-body') ||
                  document.querySelector('article') ||
                  document.querySelector('main') ||
                  document.body;
    var headings = content.querySelectorAll('h2');
    var sections = [];
    for (var i = 0; i < headings.length; i++) {
      var h = headings[i];
      var text = '';
      var el = h.nextElementSibling;
      while (el && el.tagName !== 'H2' && el.tagName !== 'HR') {
        text += ' ' + (el.textContent || '');
        el = el.nextElementSibling;
      }
      text = text.trim();
      if (text.length > 30) {
        sections.push({ title: h.textContent.trim(), text: text });
      }
    }
    return sections;
  }

  function buildWidget(sections) {
    var container = document.createElement('details');
    container.id = 'readability-advisor';
    container.style.cssText = 'margin:2em 0;padding:1em;border:1px solid #ddd;border-radius:8px;background:#fafafa;font-family:system-ui,sans-serif;font-size:14px;';

    var summary = document.createElement('summary');
    summary.style.cssText = 'cursor:pointer;font-weight:bold;font-size:16px;padding:0.3em 0;';
    summary.textContent = '📊 Readability Advisor — Section Difficulty Breakdown';
    container.appendChild(summary);

    // Overall stats
    var allText = sections.map(function (s) { return s.text; }).join(' ');
    var overallGrade = fleschKincaidGrade(allText);
    var overallJargon = jargonDensity(allText);
    var overallVerdict = verdict(overallGrade, overallJargon);

    var overallDiv = document.createElement('div');
    overallDiv.style.cssText = 'margin:1em 0;padding:0.8em;background:#fff;border-radius:6px;border-left:4px solid ' + overallVerdict.color + ';';
    overallDiv.innerHTML = '<strong>Overall: ' + overallVerdict.icon + ' ' + overallVerdict.label + '</strong>' +
      '<br>Flesch-Kincaid Grade: <strong>' + overallGrade.toFixed(1) + '</strong>' +
      ' &nbsp;|&nbsp; Avg sentence length: <strong>' + avgSentenceLength(allText).toFixed(1) + ' words</strong>' +
      ' &nbsp;|&nbsp; Jargon density: <strong>' + (overallJargon * 100).toFixed(1) + '%</strong>' +
      '<br><em>' + guidanceFor(overallVerdict) + '</em>';
    container.appendChild(overallDiv);

    // Per-section table
    var table = document.createElement('table');
    table.style.cssText = 'width:100%;border-collapse:collapse;margin-top:1em;';
    table.innerHTML = '<thead><tr style="text-align:left;border-bottom:2px solid #ddd;">' +
      '<th style="padding:6px;">Section</th>' +
      '<th style="padding:6px;">Grade</th>' +
      '<th style="padding:6px;">Avg Sentence</th>' +
      '<th style="padding:6px;">Jargon</th>' +
      '<th style="padding:6px;">Difficulty</th>' +
      '</tr></thead>';
    var tbody = document.createElement('tbody');

    for (var i = 0; i < sections.length; i++) {
      var s = sections[i];
      var g = fleschKincaidGrade(s.text);
      var j = jargonDensity(s.text);
      var v = verdict(g, j);
      var row = document.createElement('tr');
      row.style.borderBottom = '1px solid #eee';
      row.innerHTML = '<td style="padding:6px;">' + s.title + '</td>' +
        '<td style="padding:6px;">' + g.toFixed(1) + '</td>' +
        '<td style="padding:6px;">' + avgSentenceLength(s.text).toFixed(1) + ' words</td>' +
        '<td style="padding:6px;">' + (j * 100).toFixed(1) + '%</td>' +
        '<td style="padding:6px;">' + v.icon + ' ' + v.label + '</td>';
      tbody.appendChild(row);
    }
    table.appendChild(tbody);
    container.appendChild(table);

    // Reading strategy
    var hardest = sections.reduce(function (a, b) {
      return fleschKincaidGrade(a.text) >= fleschKincaidGrade(b.text) ? a : b;
    });
    var easiest = sections.reduce(function (a, b) {
      return fleschKincaidGrade(a.text) <= fleschKincaidGrade(b.text) ? a : b;
    });

    var strategy = document.createElement('div');
    strategy.style.cssText = 'margin-top:1em;padding:0.8em;background:#eef6ff;border-radius:6px;';
    strategy.innerHTML = '<strong>💡 Reading Strategy</strong><br>' +
      '• Start with "<em>' + easiest.title + '</em>" (most accessible)<br>' +
      '• Reserve energy for "<em>' + hardest.title + '</em>" (most demanding)<br>' +
      '• Estimated full read time: ~' + Math.ceil(words(allText).length / 200) + ' min at 200 wpm';
    container.appendChild(strategy);

    return container;
  }

  function init() {
    var sections = extractSections();
    if (sections.length < 2) return; // not enough content
    var widget = buildWidget(sections);
    // Insert after the abstract or first section
    var target = document.querySelector('h2');
    if (target && target.parentNode) {
      target.parentNode.insertBefore(widget, target);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
