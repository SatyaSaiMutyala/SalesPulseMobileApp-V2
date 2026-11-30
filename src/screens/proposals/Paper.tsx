import React from 'react';
import {StyleProp, StyleSheet, Text, TextStyle, View} from 'react-native';
import {Logo} from '../../components/ui';
import {fonts, fs, ms, s, vs} from '../../theme';
import {
  FIELD_RE,
  FINAL_STATUSES,
  addDays,
  amountInWords,
  fieldValue,
  fmtDate,
  lineAmount,
  money,
  num,
  parseTemplate,
  totals,
} from './proposalHelpers';

/** A run of template text with its `{{fields}}` filled in; empty ones show as amber boxes. */
function FilledText({
  draft,
  text,
  style,
}: {
  draft: any;
  text: string;
  style?: StyleProp<TextStyle>;
}) {
  const parts: React.ReactNode[] = [];
  let match: RegExpExecArray | null;
  let last = 0;
  const re = new RegExp(FIELD_RE.source, 'gi');
  const fields = parseTemplate(draft.src).f;
  while ((match = re.exec(text))) {
    if (match.index > last) {
      parts.push(text.slice(last, match.index));
    }
    const key = match[1].toLowerCase();
    const value = fieldValue(draft, key);
    const field = fields.find(f => f.k === key);
    if (value == null || String(value).trim() === '') {
      parts.push(
        <Text key={match.index} style={styles.missing}>
          [{field ? field.l : key}]
        </Text>,
      );
    } else {
      parts.push(
        field && field.t === 'date'
          ? fmtDate(value)
          : field && field.t === 'number'
          ? num(value)
          : String(value),
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    parts.push(text.slice(last));
  }
  return <Text style={[styles.body, style]}>{parts}</Text>;
}

/** Priced items table (`items`) or partner rate card (`ratecard`). */
function ItemsTable({draft, kind}: {draft: any; kind: string}) {
  const rateCard = kind === 'ratecard';
  const sum = totals(draft);
  const rows = draft.items.filter((item: any) => item.n || item.c);
  const col2 = {width: s(rateCard ? 56 : 38)};
  return (
    <View style={styles.table}>
      <View style={styles.tableHead}>
        <Text style={[styles.th, styles.flex]}>
          {rateCard ? 'Test' : 'Description'}
        </Text>
        <Text style={[styles.th, styles.right, col2]}>
          {rateCard ? 'MRP' : 'Qty'}
        </Text>
        <Text style={[styles.th, styles.right, styles.col3]}>
          {rateCard ? 'Disc.' : 'Rate'}
        </Text>
        <Text style={[styles.th, styles.right, styles.col4]}>
          {rateCard ? 'Partner rate' : 'Amount'}
        </Text>
      </View>
      {rows.length ? (
        rows.map((item: any, index: number) => (
          <View key={index} style={styles.tableRow}>
            <View style={styles.flex}>
              {!rateCard && !!item.c && (
                <Text style={styles.itemCode}>{item.c}</Text>
              )}
              <Text style={styles.itemName}>{item.n}</Text>
              {!rateCard && !!item.d && (
                <Text style={styles.itemNote}>{item.d}</Text>
              )}
              {!rateCard && +item.disc > 0 && (
                <Text style={styles.itemNote}>Discount {item.disc}%</Text>
              )}
            </View>
            <Text style={[styles.td, col2]}>
              {rateCard ? money(item.rate) : num(item.qty)}
            </Text>
            <Text style={[styles.td, styles.col3]}>
              {rateCard ? (+item.disc || 0) + '%' : money(item.rate)}
            </Text>
            <Text style={[styles.td, styles.tdBold, styles.col4]}>
              {money(lineAmount(item, rateCard))}
            </Text>
          </View>
        ))
      ) : (
        <Text style={styles.noItems}>No items added</Text>
      )}
      {!rateCard && (
        <View style={styles.totals}>
          <Text style={styles.totalLine}>{'Sub-total  ' + money(sum.sub)}</Text>
          {sum.ds > 0 && (
            <Text style={styles.totalLine}>
              {'Discount  − ' + money(sum.ds)}
            </Text>
          )}
          {+draft.gst > 0 && (
            <Text style={styles.totalLine}>
              {'GST ' + draft.gst + '%  ' + money(sum.gst)}
            </Text>
          )}
          <Text style={styles.total}>{'Total  ' + money(sum.tot)}</Text>
          <Text style={styles.words}>Rupees {amountInWords(sum.tot)} only</Text>
        </View>
      )}
    </View>
  );
}

/**
 * The proposal as a document: letterhead, addressee, the template body
 * (headings, numbered lists, paragraphs, tables), signature and footer.
 * `s` is the draft / saved snapshot.
 */
export function Paper({s: draft}: {s: any}) {
  const client = draft.cl;
  // Blocks are separated by blank lines.
  const blocks = String(draft.src)
    .split(/\n\s*\n/)
    .map(block => block.trim())
    .filter(Boolean);
  return (
    <View style={styles.paper}>
      <View style={styles.letterhead}>
        <View style={styles.flex}>
          <Logo height={46} />
        </View>
        <View style={styles.headRight}>
          <Text style={styles.docTitle}>PROPOSAL</Text>
          <Text style={styles.headMeta}>{draft.ref}</Text>
          <Text style={styles.headMeta}>Date: {fmtDate(draft.date)}</Text>
          <Text style={styles.headMeta}>
            Valid until: {fmtDate(addDays(draft.date, +draft.days || 0))}
          </Text>
        </View>
      </View>

      <View style={styles.toBlock}>
        <Text style={styles.tiny}>TO</Text>
        {client.org.trim() ? (
          <Text style={styles.org}>{client.org}</Text>
        ) : (
          <Text style={[styles.missing, styles.missingBlock]}>
            [Organisation]
          </Text>
        )}
        {!!client.att && (
          <Text style={styles.toLine}>
            Attn: {client.att}
            {client.des ? ', ' + client.des : ''}
          </Text>
        )}
        {!!client.city && <Text style={styles.toLine}>{client.city}</Text>}
      </View>

      {blocks.map((block, index) =>
        /^\{\{\s*(items|ratecard)\s*\}\}$/i.test(block) ? (
          <ItemsTable
            key={index}
            draft={draft}
            kind={block.replace(/[{}\s]/g, '').toLowerCase()}
          />
        ) : /^# /.test(block) ? (
          <FilledText
            key={index}
            draft={draft}
            text={block.slice(2)}
            style={styles.h1}
          />
        ) : /^## /.test(block) ? (
          <FilledText
            key={index}
            draft={draft}
            text={block.slice(3)}
            style={styles.h2}
          />
        ) : block.split('\n').every(line => /^- /.test(line)) ? (
          <View key={index} style={styles.list}>
            {block.split('\n').map((line, lineIndex) => (
              <View key={lineIndex} style={styles.listRow}>
                <Text style={styles.listNo}>{lineIndex + 1}.</Text>
                <View style={styles.flex}>
                  <FilledText draft={draft} text={line.slice(2)} />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <FilledText
            key={index}
            draft={draft}
            text={block}
            style={styles.para}
          />
        ),
      )}

      <View style={styles.signBlock}>
        <Text style={styles.sign}>We look forward to working with you.</Text>
        <Text style={styles.sign}>
          For{' '}
          <Text style={styles.strong}>
            TrustLab Diagnostics Private Limited
          </Text>
        </Text>
        <View style={styles.signLine} />
        <Text style={styles.tiny}>Authorised signature</Text>
        <Text style={styles.signName}>{draft.signn}</Text>
        <Text style={styles.toLine}>{draft.signd}</Text>
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footText, styles.flex]}>
          TrustLab Diagnostics Private Limited · Begumpet, Hyderabad{'\n'}CIN
          U85100TG2020PTC143059
        </Text>
        <Text style={[styles.footText, styles.right]}>
          Conditions apply.{'\n'}
          {draft.ref}
        </Text>
      </View>

      {/* Until it is approved, the document is marked so it is not handed to a client. */}
      {!FINAL_STATUSES.includes(draft.status) && (
        <View pointerEvents="none" style={styles.watermarkWrap}>
          <Text numberOfLines={1} style={styles.watermark}>
            DRAFT · NOT FOR CLIENT
          </Text>
        </View>
      )}
    </View>
  );
}

// The prototype leaves most paper text at the platform default (14px, black).
const BLACK = '#000';

const styles = StyleSheet.create({
  flex: {flex: 1},
  right: {textAlign: 'right'},
  strong: {fontFamily: fonts.bold},
  paper: {
    backgroundColor: '#fff',
    borderRadius: ms(6),
    padding: ms(16),
    borderWidth: 1,
    borderColor: '#D8D3C3',
    overflow: 'hidden',
  },
  watermarkWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watermark: {
    width: s(330),
    textAlign: 'center',
    transform: [{rotate: '-32deg'}],
    fontSize: fs(21),
    fontFamily: fonts.bold,
    color: 'rgba(179,38,30,0.16)',
    borderWidth: 4,
    borderColor: 'rgba(179,38,30,0.16)',
    paddingHorizontal: s(12),
    paddingVertical: vs(2),
    borderRadius: ms(12),
    letterSpacing: 1,
  },
  letterhead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    borderBottomWidth: 2,
    borderColor: '#1A7F71',
    paddingBottom: vs(8),
  },
  headRight: {alignItems: 'flex-end'},
  docTitle: {fontFamily: fonts.bold, fontSize: fs(11), color: BLACK},
  headMeta: {fontFamily: fonts.regular, fontSize: fs(10), color: BLACK},
  toBlock: {marginVertical: vs(10)},
  tiny: {fontFamily: fonts.regular, fontSize: fs(9.5), color: '#666'},
  org: {fontFamily: fonts.bold, fontSize: fs(13), color: BLACK},
  toLine: {fontFamily: fonts.regular, fontSize: fs(11.5), color: BLACK},
  missing: {
    backgroundColor: '#FCEBC8',
    color: '#6B4200',
    fontFamily: fonts.bold,
  },
  missingBlock: {alignSelf: 'flex-start', fontSize: fs(14)},
  body: {
    fontFamily: fonts.regular,
    fontSize: fs(12.5),
    lineHeight: fs(18),
    color: '#1c1c1c',
  },
  h1: {
    fontSize: fs(14.5),
    fontFamily: fonts.bold,
    marginBottom: vs(8),
    color: '#1A7F71',
  },
  h2: {
    fontSize: fs(12.5),
    fontFamily: fonts.bold,
    marginTop: vs(8),
    marginBottom: vs(4),
  },
  para: {marginBottom: vs(8)},
  list: {marginBottom: vs(6)},
  listRow: {flexDirection: 'row', gap: ms(6)},
  listNo: {fontFamily: fonts.regular, fontSize: fs(12.5), color: BLACK},

  table: {marginVertical: vs(6)},
  tableHead: {
    flexDirection: 'row',
    backgroundColor: '#1A7F71',
    padding: ms(5),
  },
  th: {color: '#fff', fontSize: fs(10.5), fontFamily: fonts.bold},
  col3: {width: s(50)},
  col4: {width: s(68)},
  tableRow: {
    flexDirection: 'row',
    padding: ms(5),
    borderBottomWidth: 1,
    borderColor: '#ddd',
  },
  itemCode: {fontFamily: fonts.regular, fontSize: fs(9.5), color: '#666'},
  itemName: {fontFamily: fonts.bold, fontSize: fs(11.5), color: BLACK},
  itemNote: {fontFamily: fonts.regular, fontSize: fs(10), color: '#666'},
  td: {
    fontFamily: fonts.regular,
    fontSize: fs(11),
    textAlign: 'right',
    color: BLACK,
  },
  tdBold: {fontFamily: fonts.bold},
  noItems: {
    fontFamily: fonts.regular,
    fontSize: fs(11),
    color: '#999',
    textAlign: 'center',
    padding: ms(8),
  },
  totals: {alignItems: 'flex-end', marginTop: vs(6)},
  totalLine: {fontFamily: fonts.regular, fontSize: fs(11.5), color: BLACK},
  total: {fontFamily: fonts.bold, fontSize: fs(13.5), color: BLACK},
  words: {fontFamily: fonts.regular, fontSize: fs(10.5), color: '#555'},

  signBlock: {marginTop: vs(14)},
  sign: {fontFamily: fonts.regular, fontSize: fs(12), color: BLACK},
  signLine: {
    height: vs(36),
    borderBottomWidth: 1,
    borderColor: '#999',
    width: s(160),
    marginBottom: vs(2),
  },
  signName: {fontFamily: fonts.bold, fontSize: fs(12), color: BLACK},
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: vs(14),
    borderTopWidth: 1,
    borderColor: '#ddd',
    paddingTop: vs(6),
  },
  footText: {fontFamily: fonts.regular, fontSize: fs(9), color: '#666'},
});
