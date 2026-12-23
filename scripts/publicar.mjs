// Release helper used by .github/workflows/publicar.yml.
//   conferir <tag>              fails when the tag differs from package.json
//   reunir <platform>           copies installers to publicacao/ with ASCII names
//   manifesto <owner/repo> <tag>  writes the latest.json read by the updater
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import process from "node:process";

const SAIDA = "publicacao";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));

// GitHub rewrites accented file names, which would break the update links.
const PACOTES = {
  "windows-x86_64": {
    atualizador: `sencia-clinica-${version}-windows-instalador.exe`,
    arquivos: [["nsis", ".exe", "windows-instalador.exe"]],
  },
  "darwin-aarch64": {
    atualizador: `sencia-clinica-${version}-mac-atualizacao.app.tar.gz`,
    arquivos: [
      ["macos", ".app.tar.gz", "mac-atualizacao.app.tar.gz"],
      ["dmg", ".dmg", "mac-instalador.dmg"],
    ],
  },
};

function conferir(tag) {
  if (tag !== `v${version}`)
    throw Error(
      `A tag ${tag} não corresponde à versão ${version} do package.json.`,
    );
}

function reunir(plataforma) {
  const base = "src-tauri/target/release/bundle";
  mkdirSync(SAIDA, { recursive: true });
  for (const [pasta, final, destino] of PACOTES[plataforma].arquivos) {
    const achados = readdirSync(join(base, pasta)).filter((n) =>
      n.endsWith(final),
    );
    if (achados.length !== 1)
      throw Error(`Esperava um arquivo ${final} em ${pasta}: ${achados}`);
    const origem = join(base, pasta, achados[0]);
    const nome = join(SAIDA, `sencia-clinica-${version}-${destino}`);
    copyFileSync(origem, nome);
    if (existsSync(`${origem}.sig`))
      copyFileSync(`${origem}.sig`, `${nome}.sig`);
  }
}

function manifesto(repositorio, tag) {
  conferir(tag);
  const platforms = {};
  for (const [plataforma, { atualizador }] of Object.entries(PACOTES)) {
    const assinatura = join(SAIDA, `${atualizador}.sig`);
    if (!existsSync(join(SAIDA, atualizador)))
      throw Error(`Falta ${atualizador}.`);
    platforms[plataforma] = {
      signature: readFileSync(assinatura, "utf8").trim(),
      url: `https://github.com/${repositorio}/releases/download/${tag}/${atualizador}`,
    };
    rmSync(assinatura);
  }
  writeFileSync(
    join(SAIDA, "latest.json"),
    JSON.stringify(
      {
        version,
        notes: readFileSync("docs/novidades.md", "utf8").trim(),
        pub_date: new Date().toISOString(),
        platforms,
      },
      null,
      2,
    ),
  );
}

const [acao, ...args] = process.argv.slice(2);
const acoes = { conferir, reunir, manifesto };
if (!acoes[acao]) throw Error(`Ação desconhecida: ${acao}`);
acoes[acao](...args);
