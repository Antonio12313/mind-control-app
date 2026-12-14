import logo from "../marca/logo-arco.svg";
import { Separator } from "@/shared/ui/separator";
import "@/styles/app.css";

export default function App() {
  return (
    <main className="grid min-h-screen place-content-center justify-items-center bg-paper px-8 text-center text-ink">
      <img src={logo} alt="Sencia Clínica" className="w-64" />
      <Separator className="my-8 max-w-24" />
      <p>Versão de desenvolvimento</p>
      <p className="mt-1 text-sm">
        O cadastro de pacientes ainda está indisponível.
      </p>
    </main>
  );
}
