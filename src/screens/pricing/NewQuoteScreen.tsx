import React, {useEffect, useRef} from 'react';
import {useNavigation, useRoute} from '@react-navigation/native';
import {Screen, Skeleton} from '../../components/ui';
import {useCreateQuoteMutation} from '../../features/quotes/quotesApi';
import {PricingScreen} from './PricingScreen';
import {QuoteScreen} from './QuoteScreen';

/**
 * Route 'NewQuote'.
 *   {id}                 opens that quote
 *   {lead} or {code}     starts a draft for that lead / account on the server, then opens it
 *                        ({from} makes it a revision of an earlier quote)
 *   nothing              shows the requests list with the "New special price request" sheet open
 */
export function NewQuoteScreen() {
  const params = useRoute<any>().params || {};
  if (params.id) {
    return <QuoteScreen />;
  }
  return params.lead || params.code ? <StartQuote /> : <PricingScreen />;
}

/** Asks the server for a new draft and swaps this screen for the quote. */
function StartQuote() {
  const navigation = useNavigation<any>();
  const params = useRoute<any>().params || {};
  const [createQuote] = useCreateQuoteMutation();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    createQuote({lead: params.lead, code: params.lead ? undefined : params.code, sub: params.sub, from: params.from})
      .unwrap()
      .then(result => navigation.replace('Quote', {id: result.data.id}))
      // The snackbar has said why; go back to where the person came from.
      .catch(() => navigation.goBack());
  }, [createQuote, navigation, params.lead, params.code, params.sub, params.from]);

  return (
    <Screen title="New price quote" subtitle={params.cust || params.lead || params.code} back sample={false} onBack={() => navigation.goBack()}>
      <Skeleton kind="detail" />
    </Screen>
  );
}
