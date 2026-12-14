import { useState } from "react";
import { Pressable, View } from "react-native";
import { CaretDown, CaretUp } from "phosphor-react-native";

import { GooseBriefOrder } from "@/src/api";
import { AppText } from "@/src/components/ui";
import { makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Props = {
  label: string;
  value: number;
  items?: GooseBriefOrder[];
  valueColor?: string;
  testID?: string;
};

function fmtDate(d: string | null) {
  return d ? new Date(d).toLocaleDateString("it-IT") : "—";
}

/** Riga dell'esito sincronizzazione: toccandola mostra gli ordini interessati. */
export function GooseResultRow({ label, value, items, valueColor, testID }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const canOpen = value > 0;
  const list = items ?? [];

  return (
    <View>
      <Pressable
        testID={testID}
        disabled={!canOpen}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      >
        <AppText style={[styles.label, canOpen && { color: colors.brand }]}>{label}</AppText>
        <View style={styles.right}>
          <AppText weight="bold" style={[styles.value, valueColor ? { color: valueColor } : null]}>{value}</AppText>
          {canOpen ? (open ? <CaretUp size={14} color={colors.brand} weight="bold" /> : <CaretDown size={14} color={colors.brand} weight="bold" />) : <View style={{ width: 14 }} />}
        </View>
      </Pressable>
      {open ? (
        <View style={styles.box} testID={testID ? `${testID}-list` : undefined}>
          {list.length === 0 ? (
            <AppText style={styles.empty}>Dettaglio non disponibile: rilancia la sincronizzazione.</AppText>
          ) : (
            list.map((o, i) => (
              <View key={i} style={[styles.item, i > 0 && styles.itemBorder]}>
                <View style={styles.itemTop}>
                  <AppText weight="semibold" style={styles.itemNum}>
                    {fmtDate(o.date)}{o.number ? ` · N. ${o.number}` : ""}
                  </AppText>
                  {o.company ? <AppText style={styles.itemCompany} numberOfLines={1}>{o.company}</AppText> : null}
                </View>
                <AppText style={styles.itemClient} numberOfLines={2}>{o.client}</AppText>
              </View>
            ))
          )}
          {list.length > 0 && list.length < value ? (
            <AppText style={styles.empty}>Mostrati i primi {list.length} di {value}</AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 32 },
  label: { fontSize: 14, color: c.onSurface, flex: 1 },
  right: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  value: { fontSize: 14, color: c.onSurface },
  box: {
    backgroundColor: c.surfaceSecondary, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, marginBottom: spacing.xs,
  },
  item: { paddingVertical: 6, gap: 2 },
  itemBorder: { borderTopWidth: 1, borderTopColor: c.border },
  itemTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  itemNum: { fontSize: 13, color: c.onSurface },
  itemCompany: { fontSize: 12, color: c.brand, flexShrink: 1 },
  itemClient: { fontSize: 12, color: c.muted },
  empty: { fontSize: 12, color: c.muted, paddingVertical: 4 },
}));
