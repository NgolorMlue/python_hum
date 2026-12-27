import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState, Prec, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { basicSetup } from 'codemirror';

const setActiveLineEffect = StateEffect.define();
const setErrorLineEffect = StateEffect.define();

function buildLineDecorationField(effectType, className) {
  return StateField.define({
    create() {
      return Decoration.none;
    },
    update(deco, tr) {
      let next = deco.map(tr.changes);
      for (const eff of tr.effects) {
        if (eff.is(effectType)) {
          const lineNum = eff.value;
          if (!lineNum || lineNum < 1 || lineNum > tr.state.doc.lines) {
            next = Decoration.none;
          } else {
            const builder = new RangeSetBuilder();
            const line = tr.state.doc.line(lineNum);
            builder.add(line.from, line.from, Decoration.line({ class: className }));
            next = builder.finish();
          }
        }
      }
      return next;
    },
    provide: (f) => EditorView.decorations.from(f),
  });
}

const activeLineField = buildLineDecorationField(setActiveLineEffect, 'cm-active-exec-line');
const errorLineField = buildLineDecorationField(setErrorLineEffect, 'cm-error-exec-line');

const everforestTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#1c2520',
      color: '#e6dfd1',
      height: '100%',
    },
    '.cm-content': {
      caretColor: '#e0af42',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#f0c45c',
      borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(138, 196, 152, 0.24)',
    },
    '.cm-gutters': {
      backgroundColor: '#171f1a',
      color: '#677a6e',
      borderRight: '1px solid #28352d',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#222d26',
      color: '#d8cfa6',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 248, 224, 0.035)',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(224, 175, 66, 0.22)',
      outline: '1px solid rgba(224, 175, 66, 0.5)',
      color: '#f7e6ad !important',
    },
    '.cm-tooltip': {
      backgroundColor: '#202b24',
      border: '1px solid #35473c',
      color: '#e6dfd1',
      borderRadius: '8px',
    },
  },
  { dark: true }
);

const everforestHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: '#e6916f', fontWeight: '600' },
  { tag: [tags.definition(tags.variableName), tags.function(tags.variableName)], color: '#9cd6a3' },
  { tag: [tags.propertyName, tags.attributeName], color: '#a8cfbe' },
  { tag: [tags.className, tags.typeName, tags.namespace], color: '#e8c468' },
  { tag: [tags.string, tags.special(tags.string)], color: '#a9cc7f' },
  { tag: [tags.number, tags.bool, tags.null], color: '#e2a384' },
  { tag: [tags.comment], color: '#6e8476', fontStyle: 'italic' },
  { tag: [tags.operator, tags.punctuation], color: '#b7c2b9' },
  { tag: [tags.variableName], color: '#ebe4d5' },
  { tag: [tags.self], color: '#dfa46c' },
]);

export class CodeEditor {
  constructor(parentEl, { initialCode = '', onChange = null, onRun = null } = {}) {
    this.onChange = onChange;
    this.onRun = onRun;
    this._suppressChange = false;

    const state = EditorState.create({
      doc: initialCode,
      extensions: [
        basicSetup,
        python(),
        indentUnit.of('    '),
        everforestTheme,
        syntaxHighlighting(everforestHighlight),
        activeLineField,
        errorLineField,
        Prec.highest(keymap.of([
          indentWithTab,
          {
            key: 'Ctrl-Enter',
            run: () => {
              this.onRun?.();
              return true;
            },
          },
        ])),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !this._suppressChange) {
            this.onChange?.(update.state.doc.toString());
          }
        }),
      ],
    });

    this.view = new EditorView({
      state,
      parent: parentEl,
    });
  }

  getCode() {
    return this.view.state.doc.toString();
  }

  setCode(code) {
    const next = String(code ?? '');
    this._suppressChange = true;
    this.view.dispatch({
      changes: { from: 0, to: this.view.state.doc.length, insert: next },
      selection: { anchor: next.length },
      effects: [setActiveLineEffect.of(null), setErrorLineEffect.of(null)],
    });
    this._suppressChange = false;
  }

  setActiveLine(lineNum) {
    this.view.dispatch({
      effects: setActiveLineEffect.of(lineNum || null),
    });
  }

  setErrorLine(lineNum) {
    this.view.dispatch({
      effects: setErrorLineEffect.of(lineNum || null),
    });
  }

  insertSnippet(snippet) {
    const doc = this.view.state.doc;
    const { from, to } = this.view.state.selection.main;
    if (from !== to) {
      this.view.dispatch({
        changes: { from, to, insert: snippet },
        selection: { anchor: from + snippet.length },
        scrollIntoView: true,
      });
      this.view.focus();
      return;
    }

    const line = doc.lineAt(from);
    let insertAt = from;
    let text = snippet;

    if (line.text.trim() !== '') {
      if (from === 0 && doc.length > 0) {
        insertAt = doc.length;
        const needsNewline = doc.sliceString(doc.length - 1) !== '\n';
        text = `${needsNewline ? '\n' : ''}${snippet}\n`;
      } else {
        insertAt = line.to;
        text = `\n${snippet}`;
      }
    }

    this.view.dispatch({
      changes: { from: insertAt, to: insertAt, insert: text },
      selection: { anchor: insertAt + text.length },
      scrollIntoView: true,
    });
    this.view.focus();
  }

  destroy() {
    this.view.destroy();
  }
}
