import React from 'react';
import {useRoute} from '@react-navigation/native';
import {PricingScreen} from './PricingScreen';
import {QuoteScreen} from './QuoteScreen';

/**
 * Route 'NewQuote'. With a customer, lead, draft or quote id in the params it
 * opens the quote itself; with none it shows the requests list, which opens
 * the "New special price request" sheet on arrival.
 */
export function NewQuoteScreen() {
  const params = useRoute<any>().params || {};
  return params.cust || params.lead || params.draft || params.id ? <QuoteScreen /> : <PricingScreen />;
}
