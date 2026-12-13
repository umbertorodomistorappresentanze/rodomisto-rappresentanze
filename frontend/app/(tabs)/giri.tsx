import { useEffect, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ArrowDown, ArrowUp, MapPin, MapTrifold, Plus, X } from "phosphor-react-native";

import { apiGet, apiPost, Giro } from "@/src/api";
import { AppText, Button, Loading } from "@/src/components/ui";
import { useToast } from "@/src/components/toast";
import { makeStyles, radius, spacing, useTheme } from "@/src/theme";

export default function GiriScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["giri"], queryFn: () => apiGet<Giro[]>("/giri") });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  const create = useMutation({
    mutationFn: (n: string) => apiPost<Giro>("/giri", { name: n, localities: [] }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["giri"] });
      setAdding(false);
      setName("");
      toast("Giro creato", "success");
    },
    onError: (e: any) => toast(e?.detail || "Errore", "error"),
  });

  // Ordine locale (aggiornato subito) e salvato nel database a ogni spostamento
  const [list, setList] = useState<Giro[]>([]);
  useEffect(() => {
    if (query.data) setList(query.data);
  }, [query.data]);

  async function move(index: number, dir: -1 | 1) {
    const to = index + dir;
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    [next[index], next[to]] = [next[to], next[index]];
    setList(next);
    try {
      await apiPost("/giri/reorder", { ids: next.map((g) => g.id) });
      qc.setQueryData(["giri"], next);
    } catch (e: any) {
      toast(e?.detail || "Ordine non salvato", "error");
      query.refetch();
    }
  }

  const moveLido = useMutation({
    mutationFn: () => apiPost<{ moved: number; total: number; created: boolean; giro_name: string }>(
      "/giri/move-locality", { name: "Catanzaro lido" }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["giri"] });
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast(`${r.created ? "Giro creato. " : ""}${r.moved} clienti spostati in "${r.giro_name}" (totale ${r.total})`, "success");
    },
    onError: (e: any) => toast(e?.detail || "Errore", "error"),
  });

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.headerRow}>
          <AppText weight="bold" style={styles.title}>Giri</AppText>
          <Pressable testID="add-giro-btn" onPress={() => setAdding((a) => !a)} style={styles.plusBtn}>
            {adding ? <X size={20} color={colors.onBrand} weight="bold" /> : <Plus size={20} color={colors.onBrand} weight="bold" />}
          </Pressable>
        </View>
        <AppText style={styles.sub}>Configura i giri e l&apos;ordine delle località.</AppText>
        {adding ? (
          <View style={styles.addBox}>
            <TextInput
              testID="new-giro-name"
              value={name}
              onChangeText={setName}
              placeholder="Nome del nuovo giro"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            <Button
              title="Crea giro"
              testID="create-giro-submit"
              disabled={!name.trim()}
              loading={create.isPending}
              onPress={() => create.mutate(name.trim())}
            />
          </View>
        ) : null}
        <Pressable
          testID="move-catanzaro-lido-btn"
          disabled={moveLido.isPending}
          onPress={() => moveLido.mutate()}
          style={({ pressed }) => [styles.lidoBtn, (pressed || moveLido.isPending) && { opacity: 0.7 }]}
        >
          <MapPin size={16} color={colors.brand} weight="fill" />
          <AppText weight="semibold" style={styles.lidoText}>
            {moveLido.isPending ? "Spostamento…" : "Sposta clienti in \"Catanzaro lido\""}
          </AppText>
        </Pressable>
      </View>

      {query.isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(g) => g.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: insets.bottom + spacing.xl }}
          renderItem={({ item, index }) => (
            <View style={styles.rowWrap}>
            <Pressable
              testID={`giro-manage-${item.id}`}
              onPress={() => router.push(`/giro/${item.id}`)}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.icon}>
                <MapTrifold size={22} color={colors.brand} weight="fill" />
              </View>
              <View style={{ flex: 1 }}>
                <AppText weight="semibold" style={styles.name} numberOfLines={1}>{item.name}</AppText>
                <AppText style={styles.meta}>{item.client_count ?? 0} clienti · tocca per aprire</AppText>
              </View>
            </Pressable>
            <View style={styles.arrows}>
              <Pressable
                testID={`giro-up-${item.id}`}
                disabled={index === 0}
                onPress={() => move(index, -1)}
                hitSlop={4}
                style={[styles.arrowBtn, index === 0 && { opacity: 0.3 }]}
              >
                <ArrowUp size={18} color={colors.brand} weight="bold" />
              </Pressable>
              <Pressable
                testID={`giro-down-${item.id}`}
                disabled={index === list.length - 1}
                onPress={() => move(index, 1)}
                hitSlop={4}
                style={[styles.arrowBtn, index === list.length - 1 && { opacity: 0.3 }]}
              >
                <ArrowDown size={18} color={colors.brand} weight="bold" />
              </Pressable>
            </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surfaceSecondary },
  header: {
    backgroundColor: c.surface, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg,
    borderBottomWidth: 1, borderBottomColor: c.border, gap: spacing.xs,
  },
  headerRow: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 24, color: c.onSurface, flex: 1 },
  plusBtn: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.brand, alignItems: "center", justifyContent: "center" },
  sub: { fontSize: 13, color: c.muted },
  addBox: { gap: spacing.sm, marginTop: spacing.sm },
  input: {
    borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary,
    borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: 52,
    fontFamily: "PlusJakarta-Medium", fontSize: 16, color: c.onSurface,
  },
  lidoBtn: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm, alignSelf: "flex-start",
    borderWidth: 1, borderColor: c.brand, borderRadius: radius.md,
    paddingHorizontal: spacing.md, minHeight: 40, marginTop: spacing.sm,
  },
  lidoText: { fontSize: 13, color: c.brand },
  rowWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  arrows: { gap: 4 },
  arrowBtn: {
    width: 44, height: 32, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border,
    backgroundColor: c.surface, alignItems: "center", justifyContent: "center",
  },
  row: {
    flex: 1,
    flexDirection: "row", alignItems: "center", gap: spacing.md,
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    borderRadius: radius.md, padding: spacing.md, minHeight: 68,
  },
  icon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: c.brandSecondary, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 16, color: c.onSurface },
  meta: { fontSize: 12, color: c.muted, marginTop: 2 },
}));
