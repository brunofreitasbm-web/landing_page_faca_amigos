// Kit do conectivo, lado do servidor (Node 18+, Deno, Bun, edge). Copie para o sistema novo; sem dependências.
// O ticket que volta do Hub vale 60 s e só uma vez. O servidor do sistema o troca por quem é a pessoa:
//   const pessoa = await trocarTicket(ticket, { hub, sistema, chave });
//   -> { email, nome, unidade, cargo, funcao, dono }   funcao = id da função DO SEU sistema (a lista que você publica em
//      GET /api/hub/funcoes); dono = true quando é o owner do Hub (ponha-o na função mais alta).
// Depois é só abrir a sessão do seu jeito. NUNCA coloque a chave no navegador.
export async function trocarTicket(ticket, { hub, sistema, chave, fetchImpl = fetch } = {}) {
  if (!hub || !sistema || !chave) throw new Error('hub, sistema e chave são obrigatórios');
  const r = await fetchImpl(hub, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'sso_trocar', sistema, chave, ticket }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.email) throw new Error(j.error || 'ticket inválido ou expirado');
  return { email: j.email, nome: j.nome, unidade: j.unidade, cargo: j.cargo, funcao: j.funcao, dono: j.dono === true };
}

// Consulta o disjuntor no servidor (use para RECUSAR o login direto de verdade, não só esconder a tela).
// Se o Hub não responder, libera (falha aberta).
export async function diretoLiberado(sistema, { hub, fetchImpl = fetch } = {}) {
  try {
    const r = await fetchImpl(hub, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'disjuntor_estado' }), signal: AbortSignal.timeout(3000) });
    const j = await r.json();
    return j?.estado?.[sistema] !== false;
  } catch {
    return true;
  }
}
