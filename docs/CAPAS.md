# Design system das capas do blog e do app

Versão 2.0, de 01/01/2027. Substitui a 1.0 (pintura densa, que misturava Nárnia e Harry Potter).
Vale apenas para capas de artigo. O resto do site segue `assets/design_system.html`.

## Ideia em uma frase

Cada capa é uma ilustração de livro infantil clássico, como as de Pauline Baynes nas edições coloridas de As Crônicas de Nárnia: um **desenho a nanquim**, colorido depois, sobre muito papel claro.

Referência única: Nárnia. Harry Potter e pintura de fantasia atual não entram mais.
As imagens de referência ficam em `referencias/capas-livro-ilustrado/arquivos/` (fora do Git e do site).

## Os seis sinais (todos obrigatórios)

1. **O traço aparece.** Contorno fino de pena em tudo, com hachuras e pontilhado fazendo a sombra e a textura.
2. **A cor é fina e clara.** Aguadas chapadas sobre o desenho: verde grama, verde sálvia, azul céu, ocre, marrom, vermelho tijolo, amarelo mostarda. Luz de dia, limpa.
3. **Figuras simples e elegantes**, rostos pequenos, poucas linhas. Folhas, capim, dobras e nuvens tratados de forma decorativa.
4. **Pouca profundidade.** Nada de cinema: sem luz volumétrica, brilho, partículas ou desfoque.
5. **Pinceladas brancas em diagonal** cortando a cena nos cantos. A imagem nunca parece um retângulo.
6. **Papel em volta**, creme claro `#F4F0E8`, com faixa livre no alto e embaixo.

## Nunca

- Pintura digital, anime, 3D, pôr do sol dramático, sombra pesada ou aparência de foto.
- Personagens, criaturas, composições, letreiro ou logotipo de Nárnia ou de outra obra.
- Personagem que lembre um famoso de outra série (ex.: menino de cabelo escuro bagunçado com óculos redondos).
- Deus ou Jesus representados, auréolas, santos ou iconografia católica.
- Pessoas reais, membros da igreja ou acontecimentos reais da igreja.
- Violência gráfica, demônios, texto ou assinatura dentro da arte.

## Regras da cena

1. **Um momento, não um conceito.** Alguém fazendo algo: caminhando, olhando, abrindo, esperando.
2. **A cena nasce do texto**, com os detalhes dele (roupa, objetos, lugar).
3. **Um personagem principal**, no máximo um secundário e um animal.
4. **Movimento em diagonal:** caminho, capa ao vento, braço esticado, folhas.
5. **Marca da série:** um toque de vermelho tijolo em cada capa.
6. **Fiel ao que o texto conta.** Roupa, objetos e situação combinam com o momento: nada de uniforme num dia sem aula. Na dúvida, reler o trecho antes de escrever a cena.
7. **Não entregar o segredo.** Se o texto guarda uma revelação para o leitor (comum em conto), a capa não a mostra, e legenda, resumo, temas e etiquetas também não a dizem.

## Formato e cortes

- Arte mestre horizontal 3:2, no mínimo 1536 × 1024.
- Cortes usados: 3:2 (blog), faixa larga (cartão do app) e 1200 × 630 (WhatsApp). Rostos e o foco da cena ficam no miolo, com folga de 12% em cima e embaixo.
- A capa aparece inteira no blog: o título nunca fica por cima dela.

## Título

A arte **não leva letras**. O título já aparece ao lado, em texto de verdade (lido por leitor de tela e pela busca), e os cortes cortariam o letreiro.
Se um dia a capa precisar de título (peça para rede social), ele é aplicado depois, por cima, com a fonte do site, nunca desenhado pelo gerador de imagem.

## Como produzir

1. Ler o artigo inteiro e escrever a cena em duas ou três frases.
2. Gerar no Codex (gerador de imagem) **anexando duas a quatro imagens de referência** com `-i`, só como referência de traço e cor. Sem as imagens, o resultado volta a virar pintura.
3. Revisar com rigor antes de publicar:
   - os seis sinais, um por um;
   - mãos, rostos e letras acidentais;
   - lógica do espaço (paredes, janelas, portas: o que está fora só aparece pela abertura);
   - cada objeto é um só e faz sentido (uma janela não pode parecer duas, um livro não pode parecer ter duas capas): ampliar e olhar objeto por objeto;
   - roupa e objetos conferidos com o trecho do texto;
   - semelhança com personagem conhecido;
   - segredo do texto preservado;
   - cortes nos três formatos.
   Reprovou em um item: gerar de novo dizendo exatamente o que mudar.
4. Mostrar ao Alisson antes de publicar, salvo quando ele pedir que a revisão seja feita direto.
5. Crédito: `Ilustração original criada com inteligência artificial para a Igreja Kemuel.` Registrar em `dados/creditos-imagens.json`. **Nenhuma legenda aparece embaixo da capa** no artigo (decisão do Alisson em 01/01/2027), nem no site nem no app: `capa_legenda` serve só de texto alternativo (leitor de tela) e o crédito aparece em "Créditos das imagens" no /blog.

### Pedido base

```
The attached images are STYLE references only (Pauline Baynes coloured Narnia illustrations). Match the
drawing technique faithfully. Do NOT copy characters, creatures, compositions, lettering or logo.
Mid-century British children's book illustration: a DRAWING first, coloured afterwards. Fine, clearly
visible dip-pen black ink outlines around every form, short hatching and stippling for texture and shade.
Thin, flat, light watercolour and gouache washes over the ink, like a hand-coloured line drawing. Simple,
elegant, slightly stylised figures with small delicate faces; decorative leaves, grass tufts, folds and
clouds. Flat depth, not cinematic. The picture is broken at the edges by broad diagonal white dry-brush
strokes, leaving generous warm off-white paper (#F4F0E8), most at the top and bottom.
AVOID digital painting, anime, 3D, volumetric light, glowing particles, dramatic sunset, heavy shading,
photographic detail, impasto. No text, letters, logos, borders or watermarks. Invented characters only.
No halos, saints, or depiction of God or Jesus. Landscape 3:2, 1536x1024, faces inside safe margins for a
1200x630 crop. One brick-red element.
SCENE: ...
```

## Ao trocar uma capa

- As imagens do site ficam guardadas no navegador por um ano. Toda troca de capa exige aumentar `capa_versao` no front matter do artigo (inteiro positivo; na primeira troca de uma capa sem versão, usar `2`). A montagem acrescenta `?v=N` a todas as URLs da capa, inclusive AVIF, cards, prévia social e feed do app, para quem já visitou receber a arte nova. Sem o campo, os endereços permanecem iguais.
- Atualizar também os metadados de origem, quando existirem, a legenda, o crédito e o registro em `dados/creditos-imagens.json`; preservar os originais antigos. Conferir os cortes antes de publicar.
