import React, {useEffect, useState} from 'react';
import {ProposalEditor} from './ProposalEditor';
import {TemplateChooser} from './TemplateChooser';
import {clone, newDraft, toSavedRow, userById} from './proposalHelpers';
import {setProposalsState, useProposalsState} from './proposalsStore';

/**
 * Proposal Set-up: choose a pre-drafted template, then fill it in.
 * With no draft open it shows the template chooser; otherwise the editor.
 */
export function ProposalsSetup() {
  const state = useProposalsState();
  const me = userById(state.who);
  const [draft, setDraft] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState('');
  // Bumped whenever a draft is opened, so the editor starts on "Fill in".
  const [editorKey, setEditorKey] = useState(0);

  const update = (next: any) => {
    setDraft(next);
    setDirty(true);
  };

  // "Open" on Saved proposals hands over the id of the proposal to reopen.
  useEffect(() => {
    if (state.open != null) {
      const saved = state.P.find(p => p.id === state.open);
      if (saved && saved.snap) {
        setDraft(clone(saved.snap));
        setDirty(false);
        setEditorKey(key => key + 1);
      }
      setProposalsState({open: null});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.open]);

  /** Writes the draft to the saved list (new ones go first) with an optional new status. */
  const save = (status?: string) => {
    const next = {...draft, status: status || draft.status};
    let list = state.P;
    if (next.id) {
      list = list.map(p => (p.id === next.id ? toSavedRow(next) : p));
    } else {
      next.id = list.reduce((max, p) => Math.max(max, p.id || 0), 0) + 1;
      list = [toSavedRow(next), ...list];
    }
    setProposalsState({P: list});
    setDraft(next);
    setDirty(false);
    return next;
  };

  const startFromTemplate = (template: any) => {
    setDraft(newDraft(template, me, state.P));
    setDirty(false);
    setEditorKey(key => key + 1);
  };

  if (!draft) {
    return (
      <TemplateChooser
        me={me}
        search={search}
        onSearch={setSearch}
        onUse={startFromTemplate}
      />
    );
  }

  return (
    <ProposalEditor
      key={editorKey}
      draft={draft}
      dirty={dirty}
      onChange={update}
      onSave={save}
      onClose={() => setDraft(null)}
    />
  );
}
