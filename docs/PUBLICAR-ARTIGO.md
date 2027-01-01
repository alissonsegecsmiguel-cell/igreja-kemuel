# Como publicar um artigo

Procedimento oficial para todo artigo novo do blog. O app lê os artigos do site: publicar aqui já publica em Reflexões, no app. Não há nada a fazer no projeto do app.

## Entrada

O Alisson entrega o artigo em .docx, já revisado. Ele é o autor ("Alisson Segecs"), salvo indicação contrária.

## Regra principal

O texto é publicado EXATAMENTE como está no .docx. Não corrigir, reescrever, resumir, trocar palavras, mudar pontuação nem acrescentar frases, nem no título. Preservar negritos, itálicos, subtítulos e a ordem dos parágrafos. Erro evidente de digitação: não corrigir, listar no relatório para o Alisson decidir.

Marcação de rascunho no fim do Word (por exemplo "Leia também:" sem link) só sai com autorização do Alisson, e entra em `omitir_finais`. O site já gera o bloco "Leia também".

## Quem faz

Conversão, destaques em cor e imagens são feitos pelo Codex. O Claude Code confere, testa, documenta e publica.

## Passo a passo

Primeira vez no computador: `npm install --prefix scripts`.

1. **Copiar** o .docx para `textos-blog/` (fora do Git e do deploy), com nome em minúsculas e hífens.

2. **Criar os metadados** em `textos-blog/[slug].metadata.json`:
   - `titulo`: o do .docx, literal. `slug`: minúsculas e hífens. `subtitulo`: "".
   - `resumo`: o primeiro parágrafo, literal. A meta description sai dele, cortada em 160 caracteres.
   - `categoria`: uma das já usadas no blog. `etiquetas` (opcional): lista com etiquetas extras, por exemplo `["Discipulado"]`. O artigo aparece no filtro de cada uma, e a tela mostra "Fé · Discipulado".
   - `autor`: "Alisson Segecs". `data`: a do dia da publicação, AAAA-MM-DD. `referencia`: "".
   - `temas`: de 4 a 8, tirados do texto, mais os que a busca já usa em `dados/sinonimos.json`.
   - `exemplo`: false. `recomendado`: false (true só se o Alisson pedir).
   - `capa`: "capa", `capa_legenda` e `capa_credito`.
   - A capa segue `docs/CAPAS.md`. Ao trocar uma capa, aumentar `capa_versao` (inteiro positivo; primeira troca sem versão: `2`) para renovar todas as URLs e furar o cache de um ano.
   - `omitir_finais` (opcional): linhas finais que o Alisson mandou tirar.

3. **Converter:**
   `node scripts/converter-post.mjs --literal-docx textos-blog/[arquivo].docx --metadata textos-blog/[slug].metadata.json`
   Gera `conteudo/blog/[slug].md`. Não sobrescreve um artigo existente sem `--forcar`, porque isso apaga figuras e destaques já inseridos.

4. **Destaques em cor:** nas frases centrais que JÁ estão em negrito no Word, trocar `<strong>` por `<strong class="k-article__emphasis">`. São poucas, em geral de 4 a 6. Nunca criar negrito novo nem outra cor.

5. **Imagens:** capa e até 3 no corpo, logo depois de subtítulos, com sentido no texto.
   - **Capa:** ilustração original por IA seguindo `docs/CAPAS.md`, aprovada pelo Alisson antes de publicar, com o crédito indicado nesse documento.
   - **Corpo:** só arte antiga real em domínio público: Wikimedia Commons (domínio público ou PD-Art) ou Met Open Access (CC0), com licença conferida na página. Baixar uma por vez com o User-Agent `IgrejaKemuelSite/1.0 (https://www.igrejakemuel.com.br)`. Recusa do servidor: não insistir.
   - No corpo, sem iconografia católica (santos, Virgem, papas, ícones devocionais), sem retratos ou fotos de pessoas reais e nada gerado por IA. As capas seguem também as proibições de `docs/CAPAS.md`, inclusive pessoas e eventos reais da igreja.
   - No corpo, preferir gravura ou desenho em tinta sobre papel, para conversar com os artigos já publicados.
   - A capa aparece em três cortes: 3:2 no blog, faixa larga no cartão do app e 1200×630 no WhatsApp. O centro da cena não pode ser cortado em nenhum.
   - Criar `textos-blog/[slug].imagens.json` com `capa`, `capa_foco` ("50% 30%"), `capa_card_recorte` ("3:2" para obra vertical) e `imagens` (`nome` e `arquivo`). Rodar:
     `node scripts/preparar-imagens-artigo.mjs [slug] [pasta com os originais] textos-blog/[slug].imagens.json`
     `node scripts/otimizar-imagens.mjs --slug=[slug]`
   - Imagens do corpo: legenda descritiva em português e crédito completo no artigo. Capa: sem legenda visível (a descrição vira só texto alternativo). Registrar todas em `dados/creditos-imagens.json`.
   - Não achou imagem livre confirmada para um ponto do corpo: pular esse ponto.

6. **Montar duas vezes:** `node scripts/montar-paginas.mjs`. Na segunda, todas as linhas dizem "igual". Conferir que mudaram: a página do post, `blog.html`, `index.html`, `dados/posts.json`, `dados/busca.json`, `dados/artigos-app.json` e `sitemap.xml`.

7. **Comparar com o Word:**
   `node scripts/conferir-artigo.mjs textos-blog/[arquivo].docx [slug]`
   Se houver linhas autorizadas a sair: `--omitir-finais "linha 1" "linha 2"`. Texto e negritos têm de ser idênticos. Sem isso, não publicar.

8. **Testar:** `node --test scripts/*.test.mjs` e, no navegador, o post, /blog e a home em 1440 px e 390 px. Conferir filtros, robots index, canonical, og:image, JSON-LD BlogPosting com author Person e console sem erros.

9. **Publicar:** atualizar o HANDOFF.md, adicionar arquivo por arquivo (nunca `git add .`), commit e push na main.

10. **Conferir no ar:** abrir o post, ver o console e confirmar que o artigo está em https://www.igrejakemuel.com.br/dados/artigos-app.json. O app guarda a lista por até 5 minutos; depois disso o artigo aparece sozinho ao abrir Reflexões ou o Início.

11. **Relatório para o Alisson:** link do post, imagens com fonte e licença, categoria, etiquetas e temas, resultado da comparação, possíveis erros de digitação (não corrigidos) e status do push.

## Proibições

- Publicar dados pessoais de membros, pedidos de oração ou informações internas da igreja.
- `git add .`, force push ou reescrever histórico.
- Mudar `site.indexar` ou o noindex de páginas por conta própria.
- Versículos: citação curta ou só a referência, a não ser que estejam no texto do Alisson. Aí ficam como ele escreveu.

## Como o app recebe

A montagem gera `dados/artigos-app.json` com os posts reais já publicados. O app busca esse arquivo pelo próprio servidor, por isso funciona nos dois endereços dele (app.igrejakemuel.com.br e app-kemuel.vercel.app). A leitura direta pelo navegador de outro site continua liberada só para https://app.igrejakemuel.com.br, no `vercel.json`. Para testar o app no computador, usar `node scripts/previa-reflexoes.mjs` no projeto do app, que traz um feed de exemplo, ou responder ao endereço do feed pelo navegador de testes. Não liberar localhost no `vercel.json`.
