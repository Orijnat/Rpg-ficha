"use client";

import { useEffect, useState } from "react";
import { BookOpenText, ImagePlus, Plus, Shield, Skull, Trash2, Users } from "lucide-react";
import Image from "next/image";
import { useCharacter } from "../context/CharacterContext";
import { useAuth } from "../context/AuthContext";
import { Card, EditableText, HPBar, SectionHeader } from "../components/ui";
import CharacterEntryModal from "../components/CharacterEntryModal";
import {
  deleteArquivo,
  listCampaigns,
  listCharacters,
  listCampaignNpcs,
  mintArquivoUrls,
  uploadArquivo,
} from "../../lib/api";
import { normalizePlayerImageUrl } from "../../lib/playerImages.mjs";

function PersonPortrait({ src, name, icon }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/5 text-primary/70">
        {icon || <ImagePlus size={18} aria-hidden="true" />}
        <span className="sr-only">{src ? `Imagem indisponível: ${name}` : `Sem imagem: ${name}`}</span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={`Imagem de ${name || "registro"}`}
      width={56}
      height={56}
      unoptimized
      className="h-14 w-14 shrink-0 rounded-xl border border-primary/20 object-cover"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

export default function MundoPage() {
  const { data, addPerson, removePerson, updPerson } = useCharacter();
  const { token } = useAuth();
  const [sharedNpcs, setSharedNpcs] = useState([]);
  const [sharedHeroes, setSharedHeroes] = useState([]);
  const [personModal, setPersonModal] = useState(null);
  const [signedImageUrls, setSignedImageUrls] = useState({});
  const [imageLoadMessage, setImageLoadMessage] = useState("");
  const [imageDeleteMessage, setImageDeleteMessage] = useState("");

  const imageFileIdsKey = [...new Set(
    [...(Array.isArray(data?.players) ? data.players : []), ...(Array.isArray(data?.npcs) ? data.npcs : [])]
      .map((person) => person?.image?.id)
      .filter(Boolean)
      .map(String)
  )].join("|");

  // Fichas compartilhadas pelo mestre com a mesa (somente leitura)
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    async function loadShared() {
      try {
        const campaigns = await listCampaigns(token);
        const campIds = (Array.isArray(campaigns) ? campaigns : []).map((c) => c.id);
        if (campIds.length === 0) {
          if (!cancelled) { setSharedNpcs([]); setSharedHeroes([]); }
          return;
        }
        const [npcLists, heroLists] = await Promise.all([
          Promise.all(campIds.map((id) => listCampaignNpcs(id, token).catch(() => []))),
          Promise.all(campIds.map((id) => listCharacters(token).catch(() => []))),
        ]);
        if (cancelled) return;
        const npcs = npcLists.flat().filter((n) => n?.dadosExtras?.sharedWithPlayers === true);
        const heroes = heroLists.flat().filter((c) => c?.dadosExtras?.sharedWithPlayers === true && c?.userId && c.readOnly !== false);
        setSharedNpcs(npcs);
        setSharedHeroes(heroes);
      } catch {
        if (!cancelled) { setSharedNpcs([]); setSharedHeroes([]); }
      }
    }
    loadShared();
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (!token || !imageFileIdsKey) return undefined;
    let cancelled = false;
    const ids = imageFileIdsKey.split("|");

    mintArquivoUrls(ids, token)
      .then((response) => {
        if (cancelled) return;
        const urls = Object.fromEntries(
          Object.entries(response || {})
            .map(([id, value]) => [String(id), value?.readUrl])
            .filter(([, url]) => typeof url === "string" && url)
        );
        setSignedImageUrls((current) => ({ ...current, ...urls }));
        if (ids.some((id) => !urls[id])) {
          setImageLoadMessage("Uma ou mais imagens enviadas não puderam ser carregadas.");
        } else {
          setImageLoadMessage("");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setImageLoadMessage(`Não foi possível carregar as imagens enviadas: ${error?.message || "erro desconhecido"}`);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [imageFileIdsKey, token]);

  const handleSavePerson = async (listKey, values) => {
    let image;
    if (values.imageUrl) image = { url: values.imageUrl };

    if (values.imageFile) {
      if (!data?.id) throw new Error("Não foi possível vincular a imagem à ficha atual.");
      const uploaded = await uploadArquivo(values.imageFile, {
        personagemId: data.id,
        campanhaId: data.campanhaId || undefined,
        contexto: "anotacao",
      }, token);
      const fileId = uploaded?.arquivo?.id;
      if (!fileId) throw new Error("O servidor não retornou o identificador da imagem enviada.");

      image = {
        id: String(fileId),
        name: uploaded?.arquivo?.nomeOriginal || values.imageFile.name,
      };
      setImageLoadMessage("");
      if (uploaded?.readUrl) {
        setSignedImageUrls((current) => ({ ...current, [String(fileId)]: uploaded.readUrl }));
      }
    }

    addPerson(listKey, {
      name: values.name,
      note: values.note,
      ...(image ? { image } : {}),
    });
  };

  const handleRemovePerson = async (listKey, person) => {
    setImageLoadMessage("");
    setImageDeleteMessage("");
    removePerson(listKey, person.id);
    const fileId = person.image?.id;
    if (!fileId) return;

    setImageDeleteMessage("");
    try {
      await deleteArquivo(fileId, token);
      setSignedImageUrls((current) => {
        const next = { ...current };
        delete next[String(fileId)];
        return next;
      });
    } catch (error) {
      setImageDeleteMessage(`O cadastro foi removido, mas não foi possível apagar sua imagem: ${error?.message || "erro desconhecido"}`);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      {imageLoadMessage && (
        <p role="status" className="sm:col-span-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-xs text-amber-200">
          {imageLoadMessage}
        </p>
      )}
      {imageDeleteMessage && (
        <p role="alert" className="sm:col-span-2 rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 py-2 text-xs text-rose-200">
          {imageDeleteMessage}
        </p>
      )}
      {["players", "npcs"].map((listKey) => {
        const isPlayers = listKey === "players";
        const list = data?.[listKey] || [];

        return (
          <Card key={listKey}>
            <div className="mb-4 flex items-center justify-between">
              <SectionHeader
                title={isPlayers ? "Companheiros da Mesa" : "NPCs & Contatos"}
                subtitle={
                  isPlayers
                    ? "Aliados de jornada e aventureiros do grupo"
                    : "Figuras notórias, mercadores e informantes do mundo"
                }
                icon={isPlayers ? <Users size={15} /> : <Skull size={15} />}
              />
              <button
                type="button"
                onClick={() => setPersonModal(listKey)}
                className="flex min-h-11 items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 px-3 py-1 font-cinzel text-xs font-bold text-primary transition-all hover:bg-primary/20 hover:text-foreground active:scale-95 shadow-sm"
                title={isPlayers ? "Adicionar jogador" : "Adicionar NPC"}
                aria-label={isPlayers ? "Adicionar companheiro da mesa" : "Adicionar NPC ou contato pessoal"}
              >
                <Plus size={13} />
                <span>Adicionar</span>
              </button>
            </div>

            {list.length === 0 ? (
              <div className="rounded-xl border border-dashed border-primary/20 p-6 text-center font-journal text-xs italic text-muted-foreground">
                {isPlayers
                  ? "Nenhum companheiro registrado nesta comitiva."
                  : "Nenhum contato ou NPC registrado ainda."}
              </div>
            ) : (
              <div className="space-y-2">
                {list.map((person) => {
                  const imageSrc =
                    normalizePlayerImageUrl(person.image?.url) ||
                    normalizePlayerImageUrl(signedImageUrls[String(person.image?.id)]) ||
                    "";

                  return (
                    <div
                      key={person.id}
                      className="group flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition-all hover:border-primary/20 hover:bg-secondary/40"
                    >
                      <PersonPortrait
                        key={imageSrc || "no-image"}
                        src={imageSrc}
                        name={person.name}
                        icon={isPlayers ? <Users size={18} aria-hidden="true" /> : <Skull size={18} aria-hidden="true" />}
                      />
                      <div className="flex-1 space-y-1 min-w-0">
                        <EditableText
                          value={person.name}
                          onChange={(value) => updPerson(listKey, person.id, { name: value })}
                          className="font-cinzel text-sm font-bold text-foreground block"
                          label="Nome"
                        />
                        <EditableText
                          value={person.note}
                          onChange={(value) => updPerson(listKey, person.id, { note: value })}
                          className="font-journal text-xs italic text-muted-foreground block"
                          placeholder="Adicionar nota ou vínculo..."
                          label="Notas"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePerson(listKey, person)}
                        className="rounded-lg p-1.5 text-muted-foreground opacity-60 transition-all group-hover:opacity-100 hover:bg-destructive/20 hover:text-destructive active:scale-95"
                        title="Remover"
                        aria-label={`Remover ${person.name || (isPlayers ? "companheiro" : "NPC")}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        );
      })}

      {(sharedNpcs.length > 0 || sharedHeroes.length > 0) && (
        <Card className="sm:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <SectionHeader
              title="Fichas Compartilhadas pelo Mestre"
              subtitle="Conteúdo da mesa visível apenas nesta campanha (somente leitura)"
              icon={<BookOpenText size={15} />}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sharedHeroes.map((hero) => (
              <div key={`hero-${hero.id}`} className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4">
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-amber-400" />
                  <div>
                    <strong className="font-cinzel text-sm text-foreground">{hero.name}</strong>
                    <p className="font-journal text-xs italic text-muted-foreground">
                      Herói · {hero.customClass || hero.job || ""} · Nível {hero.level || 1}
                    </p>
                  </div>
                </div>
                <div className="mt-2">
                  <HPBar hp={hero.hp ?? 10} max={hero.hpMax ?? 10} />
                  <p className="mt-1 text-right font-mono text-[10px] text-muted-foreground">{hero.hp ?? 10}/{hero.hpMax ?? 10} PV</p>
                </div>
              </div>
            ))}

            {sharedNpcs.map((npc) => (
              <div key={`npc-${npc.id}`} className="rounded-xl border border-purple-400/30 bg-purple-500/10 p-4">
                <div className="flex items-center gap-2">
                  <Skull size={16} className="text-purple-300" />
                  <div>
                    <strong className="font-cinzel text-sm text-foreground">{npc.nome}</strong>
                    <p className="font-journal text-xs italic text-muted-foreground">
                      {npc.papel || "NPC"} · {npc.dadosExtras?.status || "Ativo"}
                    </p>
                  </div>
                </div>
                <div className="mt-2">
                  <HPBar hp={npc.hp ?? npc.hpMax ?? 10} max={npc.hpMax ?? npc.hp ?? 10} />
                  <p className="mt-1 text-right font-mono text-[10px] text-muted-foreground">{npc.hp ?? 10}/{npc.hpMax ?? 10} PV</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      {personModal && (
        <CharacterEntryModal
          title={personModal === "players" ? "Adicionar Companheiro" : "Adicionar NPC ou Contato"}
          description={personModal === "players"
            ? "Registre um aliado ou aventureiro da sua comitiva."
            : "Anote uma figura importante para a sua jornada."}
          fields={[
            { name: "name", label: "Nome", required: true, placeholder: "Informe o nome" },
            { name: "note", label: "Nota ou vínculo", required: false, multiline: true, placeholder: "Como conhece essa pessoa? (opcional)", maxLength: 500 },
          ]}
          enableImageInput
          onSave={(values) => handleSavePerson(personModal, values)}
          onClose={() => setPersonModal(null)}
        />
      )}
    </div>
  );
}
