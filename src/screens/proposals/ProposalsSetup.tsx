import React, {useEffect, useState} from 'react';
import {showSnack} from '../../components/ui';
import type {ApiSuccess} from '../../api/types';
import {
  useLazyProposalQuery,
  useNewProposalVersionMutation,
  useProposalOptionsQuery,
  useSaveProposalMutation,
  useSetProposalStatusMutation,
  useSubmitProposalMutation,
  useWithdrawProposalMutation,
} from '../../features/proposals/proposalsApi';
import type {
  ProposalDetail,
  ProposalDraft,
  ProposalTemplate,
} from '../../features/proposals/proposalsApi';
import {ProposalEditor} from './ProposalEditor';
import {TemplateChooser} from './TemplateChooser';
import {clone, newDraft, toForm} from './proposalHelpers';
import {setProposalsState, useProposalsState} from './proposalsStore';

/**
 * Proposal Set-up: choose a pre-drafted template, fill it in, and submit it for approval.
 * With no draft open it shows the template chooser; otherwise the editor.
 *
 * Templates and proposals are on the server (features/proposals/proposalsApi.ts). So is the
 * approval: after every save, submit, withdrawal or new version the server sends back where
 * the proposal now stands (`saved`), and the editor shows exactly that.
 */
export function ProposalsSetup() {
  const state = useProposalsState();
  const {data: options} = useProposalOptionsQuery();
  const [loadProposal] = useLazyProposalQuery();
  const [saveProposal, saving] = useSaveProposalMutation();
  const [submitProposal, submitting] = useSubmitProposalMutation();
  const [withdrawProposal, withdrawing] = useWithdrawProposalMutation();
  const [newProposalVersion, versioning] = useNewProposalVersionMutation();
  const [setProposalStatus, marking] = useSetProposalStatusMutation();
  /** The proposal as it is being edited. */
  const [draft, setDraft] = useState<ProposalDraft | null>(null);
  /** The proposal as the server last sent it: status, approval, history, what I may do. */
  const [saved, setSaved] = useState<ProposalDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  // Bumped whenever a draft is opened, so the editor starts on "Fill in".
  const [editorKey, setEditorKey] = useState(0);

  const busy =
    saving.isLoading ||
    submitting.isLoading ||
    withdrawing.isLoading ||
    versioning.isLoading ||
    marking.isLoading;

  const update = (next: ProposalDraft) => {
    setDraft(next);
    setDirty(true);
  };

  /** Takes the server's copy as the truth. */
  const take = (detail: ProposalDetail) => {
    setSaved(detail);
    if (detail.snap) {
      setDraft(clone(detail.snap));
    }
    setDirty(false);
  };

  // "Open" on Saved proposals hands over the id of the proposal to reopen.
  useEffect(() => {
    if (state.open != null) {
      const id = state.open;
      setProposalsState({open: null});
      loadProposal(id, false)
        .unwrap()
        .then(detail => {
          if (detail.snap) {
            take(detail);
            setEditorKey(key => key + 1);
          }
        })
        .catch(() => {
          // The snackbar has said why.
        });
    }
  }, [state.open, loadProposal]);

  /** Runs one call, shows what the server says, and takes its copy. False when it was refused. */
  const run = async (
    call: () => Promise<ApiSuccess<ProposalDetail>>,
  ): Promise<boolean> => {
    try {
      const done = await call();
      take(done.data);
      showSnack(done.message);
      return true;
    } catch {
      // The snackbar has said why; the form stays as it is.
      return false;
    }
  };

  const save = () =>
    draft
      ? run(() => saveProposal({id: draft.id, form: toForm(draft)}).unwrap())
      : Promise.resolve(false);

  /** Submits for approval; what was typed is saved first. */
  const submit = async (note: string): Promise<boolean> => {
    if (!draft) {
      return false;
    }
    let id = draft.id;
    if (!id || dirty) {
      try {
        const kept = await saveProposal({id, form: toForm(draft)}).unwrap();
        take(kept.data);
        id = kept.data.id;
      } catch {
        return false;
      }
    }
    return run(() => submitProposal({id: id as number, note}).unwrap());
  };

  const startFromTemplate = (template: ProposalTemplate) => {
    if (!options) {
      return;
    }
    setDraft(newDraft(template, options));
    setSaved(null);
    setDirty(false);
    setEditorKey(key => key + 1);
  };

  if (!draft) {
    return <TemplateChooser options={options} onUse={startFromTemplate} />;
  }

  const id = draft.id as number;
  return (
    <ProposalEditor
      key={editorKey}
      draft={draft}
      saved={saved}
      dirty={dirty}
      busy={busy}
      options={options}
      onChange={update}
      onSave={save}
      onSubmit={submit}
      onWithdraw={() => run(() => withdrawProposal(id).unwrap())}
      onNewVersion={() => run(() => newProposalVersion(id).unwrap())}
      onSend={to =>
        run(() => setProposalStatus({id, status: 'Sent', to}).unwrap())
      }
      onClose={() => {
        setDraft(null);
        setSaved(null);
      }}
    />
  );
}
