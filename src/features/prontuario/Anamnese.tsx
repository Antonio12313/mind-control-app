import { useRef, useState } from "react";
import { Painel } from "@/shared/ui/base";
import { dataBr, idade, local } from "@/shared/datas";
import { Erro } from "../pacientes/interface";
import { mensagem, type Paciente } from "../pacientes/schema";
import { anamnese, familiar, opcoes, rotulos, type Anamnese } from "./schema";
import { salvarAnamnese } from "./service";

const etapas = ["Identificação", "Família", "Demandas", "Percepções"];
const percepcoes = [
  "choro",
  "tristeza",
  "pensamento",
  "linguagem",
  "risco",
] as const;
const demandas = [
  "queixa",
  "desde",
  "situacoes",
  "rede",
  "expectativas",
  "objetivos",
  "medicacao",
  "substancias",
] as const;
const seletores = ["escolaridade", "estado_civil", "cor"] as const;
type Familiar = Anamnese["familia"][number];

export function EditorAnamnese({
  p,
  inicial,
  fechar,
}: {
  p: Paciente;
  inicial: Anamnese | null;
  fechar: () => void;
}) {
  const [etapa, mudar] = useState(0),
    [a, definir] = useState(() => inicial ?? anamnese.parse({}));
  const [status, informar] = useState(""),
    [erro, falha] = useState(""),
    [ocupado, ocupar] = useState(false);
  const fila = useRef(Promise.resolve()),
    alterado = useRef(false);
  function salvar(dados: Anamnese) {
    informar("Salvando…");
    const escrita = fila.current.then(() => salvarAnamnese(p.id, dados));
    fila.current = escrita.catch(() => {});
    return escrita;
  }
  function alterar(campos: Partial<Anamnese>) {
    const dados = { ...a, ...campos, rascunho: 1 as const };
    definir(dados);
    alterado.current = true;
    void salvar(dados).then(
      () => {
        informar("Rascunho salvo");
        falha("");
      },
      (e) => {
        falha(mensagem(e));
        informar("Rascunho não salvo");
      },
    );
  }
  async function concluir(rascunho: boolean) {
    if (ocupado) return;
    if (rascunho && !alterado.current) {
      fechar();
      return;
    }
    ocupar(true);
    try {
      await salvar({ ...a, rascunho: rascunho ? 1 : 0 });
      fechar();
    } catch (e) {
      falha(mensagem(e));
      informar("");
      ocupar(false);
    }
  }
  function membro(i: number, campos: Partial<Familiar>) {
    alterar({
      familia: a.familia.map((m, j) => (j === i ? { ...m, ...campos } : m)),
    });
  }
  const texto = (k: (typeof demandas)[number] | "observacoes") => (
    <label key={k}>
      {rotulos[k]}
      <textarea
        rows={2}
        maxLength={k === "desde" ? 255 : 5000}
        value={a[k]}
        onChange={(e) => alterar({ [k]: e.target.value })}
      />
    </label>
  );
  return (
    <Painel titulo="Anamnese" fechar={() => void concluir(true)}>
      <div
        role="group"
        aria-label="Etapas"
        className="flex flex-wrap gap-2 mb-4"
      >
        {etapas.map((nome, i) => (
          <button
            key={nome}
            className={etapa === i ? "primario" : "link"}
            onClick={() => mudar(i)}
          >
            {nome}
          </button>
        ))}
      </div>
      <fieldset disabled={ocupado} className="grid gap-3">
        {etapa === 0 && (
          <>
            <p>
              {p.nome}
              {p.nome_social && " · " + p.nome_social}
              <br />
              {p.nascimento && dataBr(p.nascimento) + " · "}
              {idade(p.nascimento, local())}
            </p>
            {(["genero", "ocupacao"] as const).map((k) => (
              <label key={k}>
                {rotulos[k]}
                <input
                  maxLength={255}
                  value={a[k]}
                  onChange={(e) => alterar({ [k]: e.target.value })}
                />
              </label>
            ))}
            {seletores.map((k) => (
              <label key={k}>
                {rotulos[k]}
                <select
                  value={a[k]}
                  onChange={(e) => alterar({ [k]: e.target.value })}
                >
                  {opcoes[k].map((v) => (
                    <option key={v} value={v}>
                      {v || "Não informado"}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </>
        )}
        {etapa === 1 && (
          <>
            {a.familia.map((f, i) => (
              <fieldset className="painel" key={i}>
                <legend>Familiar {i + 1}</legend>
                <label>
                  Nome
                  <input
                    value={f.nome}
                    maxLength={255}
                    onChange={(e) => membro(i, { nome: e.target.value })}
                  />
                </label>
                <label>
                  Idade
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={f.idade ?? ""}
                    onChange={(e) =>
                      membro(i, {
                        idade:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Parentesco
                  <input
                    value={f.parentesco}
                    maxLength={255}
                    onChange={(e) => membro(i, { parentesco: e.target.value })}
                  />
                </label>
                <label>
                  Profissão ou ocupação
                  <input
                    value={f.ocupacao}
                    maxLength={255}
                    onChange={(e) => membro(i, { ocupacao: e.target.value })}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!f.faz_atendimento}
                    onChange={(e) =>
                      membro(i, { faz_atendimento: e.target.checked ? 1 : 0 })
                    }
                  />{" "}
                  Faz atendimento psicológico
                </label>
                <button
                  className="link"
                  onClick={() => {
                    if (confirm("Remover este familiar da anamnese?"))
                      alterar({ familia: a.familia.filter((_, j) => i !== j) });
                  }}
                >
                  Remover
                </button>
              </fieldset>
            ))}
            <button
              className="contorno"
              onClick={() =>
                alterar({ familia: [...a.familia, familiar.parse({})] })
              }
            >
              Adicionar familiar
            </button>
          </>
        )}
        {etapa === 2 && (
          <>
            {demandas.map(texto)}
            <label>
              <input
                type="checkbox"
                checked={!!a.acompanhamento}
                onChange={(e) =>
                  alterar({
                    acompanhamento: e.target.checked ? 1 : 0,
                    duracao_anterior: "",
                  })
                }
              />{" "}
              Já fez acompanhamento
            </label>
            {!!a.acompanhamento && (
              <label>
                Por quanto tempo
                <input
                  value={a.duracao_anterior}
                  maxLength={255}
                  onChange={(e) =>
                    alterar({ duracao_anterior: e.target.value })
                  }
                />
              </label>
            )}
          </>
        )}
        {etapa === 3 && (
          <>
            {percepcoes.map((k) => (
              <label key={k}>
                {rotulos[k]}
                <select
                  value={a[k] ?? ""}
                  onChange={(e) =>
                    alterar({
                      [k]:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                >
                  <option value="">Não avaliado</option>
                  <option value="1">Sim</option>
                  <option value="0">Não</option>
                </select>
              </label>
            ))}
            {texto("observacoes")}
          </>
        )}
        <small role="status">{status}</small>
        <Erro texto={erro} />
        <div className="par">
          <button className="link" onClick={() => void concluir(true)}>
            Fechar
          </button>
          {etapa < 3 ? (
            <button className="primario" onClick={() => mudar(etapa + 1)}>
              Próxima etapa
            </button>
          ) : (
            <button className="primario" onClick={() => void concluir(false)}>
              Salvar anamnese
            </button>
          )}
        </div>
      </fieldset>
    </Painel>
  );
}
