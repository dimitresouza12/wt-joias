// Cria ou troca a senha de um administrador do painel.
// Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:criar
import { criarAdmin } from "./seed-catalogo.mts";

const email = process.env.ADMIN_EMAIL;
const senha = process.env.ADMIN_PASSWORD;
if (!email || !senha) {
  console.error("Defina ADMIN_EMAIL e ADMIN_PASSWORD (mínimo de 10 caracteres).");
  process.exit(1);
}
await criarAdmin(email, senha);
console.log(`Administrador ${email.toLowerCase()} pronto.`);
