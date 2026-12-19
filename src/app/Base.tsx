import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { z } from "zod";
import { CircleAlert, LockKeyhole, Printer } from "lucide-react";
import { dataBr, hora, local } from "@/shared/datas";
import "./base.css";

const destino = z.object({
  pasta: z.string().nullable(),
  ultima: z.number().int().nullable(),
  falha: z.boolean(),
});
type Destino = z.infer<typeof destino>;
const segredo = z
  .string()
  .refine(
    (s) => !!s.trim() && new TextEncoder().encode(s).length <= 1024,
    "Preencha a senha ou o código de recuperação.",
  );
const acesso = z
  .object({
    segredo: segredo.optional(),
    nova: segredo.optional(),
    confirmacao: z.string().optional(),
  })
  .refine(
    (d) => d.nova === d.confirmacao,
    "As senhas não coincidem. Confira a confirmação.",
  );
const lerDestino = async () => destino.parse(await invoke("destino"));
const mensagem = (erro: unknown) =>
  erro instanceof z.ZodError
    ? erro.issues[0].message
    : typeof erro === "string"
      ? erro
      : "Não consegui concluir. Tente novamente.";
type Tela =
  | "carregando"
  | "criar"
  | "entrar"
  | "recuperar"
  | "codigo"
  | "aberto"
  | "restaurar";
function Aviso({ texto }: { texto: string }) {
  return texto ? (
    <p role="alert" className="base-aviso">
      <CircleAlert />
      {texto}
    </p>
  ) : null;
}

function Restaurar({
  pronto,
  cancelar,
}: {
  pronto: () => void;
  cancelar: () => void;
}) {
  const [recuperar, mudar] = useState(false),
    [erro, avisar] = useState(""),
    [ocupado, aguarde] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    aguarde(true);
    try {
      const valor = segredo.parse(new FormData(e.currentTarget).get("segredo"));
      await invoke("restaurar", { segredo: valor, recuperar });
      pronto();
    } catch (error) {
      avisar(mensagem(error));
    } finally {
      aguarde(false);
    }
  }
  return (
    <form className="base-form" onSubmit={enviar}>
      <h2>Restaurar uma cópia</h2>
      <p>
        Selecione a pasta da cópia que contém clinica.db e chaves.json. O app
        vai guardar os dados atuais antes da troca. Depois, entre com a senha da
        cópia ou redefina a senha usando o código.
      </p>
      <label>
        <input
          type="checkbox"
          checked={recuperar}
          onChange={(e) => mudar(e.target.checked)}
        />{" "}
        Usar código de recuperação
      </label>
      <label>
        {recuperar ? "Código da cópia" : "Senha da cópia"}
        <input name="segredo" type="password" required autoComplete="off" />
      </label>
      <Aviso texto={erro} />
      <button disabled={ocupado} className="primario">
        {ocupado ? "Aguarde…" : "Escolher cópia para restaurar"}
      </button>
      <button type="button" disabled={ocupado} onClick={cancelar}>
        Cancelar
      </button>
    </form>
  );
}

const atraso = (d: Destino) =>
  d.falha
    ? "A última cópia falhou. Confira a pasta em Ajustes."
    : !d.ultima
      ? "Escolha uma pasta e guarde uma cópia antes de usar dados reais."
      : Date.now() / 1000 - d.ultima > 604800
        ? "A última cópia tem mais de sete dias. Guarde outra em Ajustes."
        : "";
const atualizado = "sencia-copia";
export function Seguranca() {
  const [dados, set] = useState<Destino>(),
    [erro, avisar] = useState(""),
    [ocupado, aguarde] = useState(false),
    [restaurar, mudar] = useState(false);
  useEffect(() => {
    if (isTauri())
      void lerDestino()
        .then(set)
        .catch((e) => avisar(mensagem(e)));
  }, []);
  if (!isTauri()) return null;
  async function guardar(escolher: boolean) {
    aguarde(true);
    avisar("");
    try {
      const d = destino.parse(await invoke("guardar", { escolher }));
      set(d);
      window.dispatchEvent(new Event(atualizado));
    } catch (e) {
      avisar(mensagem(e));
    } finally {
      aguarde(false);
    }
  }
  const data = dados?.ultima ? new Date(dados.ultima * 1000) : null;
  return (
    <section className="painel base-config">
      <h2>Cópias de segurança</h2>
      <p>
        Última cópia ·{" "}
        {data
          ? dataBr(local(data)) +
            " às " +
            hora(data.getHours() * 60 + data.getMinutes())
          : "Nenhuma"}
      </p>
      <p>
        {dados?.pasta ??
          "Escolha uma pasta local ou sincronizada para as cópias."}
      </p>
      <p>
        O app mantém as 30 mais recentes. Uma cópia é feita ao encerrar e
        diariamente durante o uso.
      </p>
      <Aviso texto={erro || (dados ? atraso(dados) : "")} />
      <div className="flex flex-wrap gap-3">
        <button
          disabled={ocupado}
          className="primario"
          onClick={() => guardar(!dados?.pasta)}
        >
          {ocupado ? "Guardando…" : "Guardar cópia agora"}
        </button>
        <button
          disabled={ocupado}
          className="contorno"
          onClick={() => guardar(true)}
        >
          Escolher pasta
        </button>
        {!restaurar && (
          <button disabled={ocupado} onClick={() => mudar(true)}>
            Restaurar cópia
          </button>
        )}
      </div>
      {restaurar && (
        <Restaurar
          cancelar={() => mudar(false)}
          pronto={() => window.location.reload()}
        />
      )}
    </section>
  );
}

function AlertaCopia() {
  const [texto, avisar] = useState("");
  useEffect(() => {
    const atualizar = () => {
      void lerDestino()
        .then((d) => avisar(d.ultima || d.falha ? atraso(d) : ""))
        .catch(() => {});
    };
    atualizar();
    window.addEventListener(atualizado, atualizar);
    const timer = window.setInterval(atualizar, 60_000);
    return () => {
      window.removeEventListener(atualizado, atualizar);
      window.clearInterval(timer);
    };
  }, []);
  return texto ? (
    <div className="base-alerta">
      <Aviso texto={texto} />
    </div>
  ) : null;
}

export function Base({
  children,
}: {
  children: (bloquear: () => void) => ReactNode;
}) {
  const [tela, ir] = useState<Tela>("carregando"),
    [codigo, setCodigo] = useState(""),
    [erro, avisar] = useState(""),
    [ocupado, aguarde] = useState(false);
  const nativo = isTauri();
  const bloquear = useCallback(() => {
    if (!nativo) return;
    ir("entrar");
    aguarde(true);
    setCodigo("");
    avisar("");
    void invoke("bloquear")
      .catch(() => window.location.reload())
      .finally(() => aguarde(false));
  }, [nativo]);
  useEffect(() => {
    if (nativo)
      void invoke<boolean>("situacao")
        .then((existe) => ir(existe ? "entrar" : "criar"))
        .catch((e) => avisar(mensagem(e)));
  }, [nativo]);
  useEffect(() => {
    if (!nativo || !(tela === "aberto" || tela === "codigo")) return;
    let ultimo = Date.now(),
      enviado = 0;
    function verificar() {
      if (Math.abs(Date.now() - ultimo) >= 600_000) {
        bloquear();
        return false;
      }
      return true;
    }
    function atividade(e?: Event) {
      if (!verificar()) return;
      if (
        e instanceof KeyboardEvent &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "l"
      ) {
        e.preventDefault();
        e.stopPropagation();
        bloquear();
        return;
      }
      ultimo = Date.now();
      if (ultimo - enviado >= 2000) {
        enviado = ultimo;
        void invoke("atividade").catch(bloquear);
      }
    }
    const eventos = ["keydown", "pointerdown", "pointermove", "wheel"];
    atividade();
    eventos.forEach((k) => window.addEventListener(k, atividade, true));
    window.addEventListener("focus", verificar);
    const timer = window.setInterval(verificar, 1000);
    return () => {
      eventos.forEach((k) => window.removeEventListener(k, atividade, true));
      window.removeEventListener("focus", verificar);
      window.clearInterval(timer);
    };
  }, [nativo, tela, bloquear]);

  if (!nativo && import.meta.env.DEV) return children(bloquear);
  if (tela === "aberto")
    return (
      <>
        {children(bloquear)}
        <AlertaCopia />
      </>
    );
  const criar = tela === "criar",
    recuperar = tela === "recuperar";
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    aguarde(true);
    avisar("");
    try {
      const dados = acesso.parse(
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      if (criar) {
        const c = await invoke<string>("criar", {
          senha: segredo.parse(dados.nova),
        });
        setCodigo(c);
        ir("codigo");
      } else {
        await invoke("abrir", {
          segredo: segredo.parse(dados.segredo),
          nova: dados.nova ?? null,
        });
        ir("aberto");
      }
    } catch (e) {
      avisar(mensagem(e));
    } finally {
      aguarde(false);
    }
  }
  return (
    <div className="base">
      <div className="base-conteudo">
        <span className="base-logo" role="img" aria-label="Sencia Clínica" />
        {tela === "carregando" ? (
          erro ? (
            <Aviso texto={erro} />
          ) : (
            <p>Abrindo…</p>
          )
        ) : tela === "restaurar" ? (
          <Restaurar pronto={() => ir("entrar")} cancelar={() => ir("criar")} />
        ) : tela === "codigo" ? (
          <div className="base-form">
            <h2>Código de recuperação</h2>
            <p>
              Imprima e guarde este código em local seguro, separado do
              computador. Ele só aparece uma vez. Se perder a senha e o código,
              você perderá o acesso aos dados.
            </p>
            <code>{codigo}</code>
            <button className="contorno" onClick={() => window.print()}>
              <Printer />
              Imprimir código
            </button>
            <button
              className="primario"
              onClick={() => {
                setCodigo("");
                ir("aberto");
              }}
            >
              Guardei o código
            </button>
          </div>
        ) : (
          <form className="base-form" key={tela} onSubmit={enviar}>
            <h2>
              {criar
                ? "Crie sua senha"
                : recuperar
                  ? "Recuperar acesso"
                  : "Desbloquear"}
            </h2>
            {criar && (
              <p>
                Se perder a senha e o código de recuperação, os dados serão
                perdidos. Ative o FileVault no Mac ou o BitLocker no Windows. Em
                Ajustes, escolha uma pasta de cópias antes de cadastrar
                pacientes.
              </p>
            )}
            {!criar && (
              <label>
                {recuperar ? "Código de recuperação" : "Senha"}
                <input
                  type="password"
                  name="segredo"
                  required
                  autoComplete="off"
                />
              </label>
            )}
            {(criar || recuperar) && (
              <>
                <label>
                  Nova senha
                  <input
                    type="password"
                    name="nova"
                    required
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  Confirme a senha
                  <input
                    type="password"
                    name="confirmacao"
                    required
                    autoComplete="new-password"
                  />
                </label>
              </>
            )}
            <Aviso texto={erro} />
            <button className="primario" disabled={ocupado}>
              <LockKeyhole />
              {ocupado
                ? "Aguarde…"
                : criar
                  ? "Criar senha"
                  : recuperar
                    ? "Salvar nova senha"
                    : "Entrar"}
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {
                avisar("");
                ir(criar ? "restaurar" : recuperar ? "entrar" : "recuperar");
              }}
            >
              {criar
                ? "Restaurar uma cópia"
                : recuperar
                  ? "Voltar"
                  : "Esqueci minha senha"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
