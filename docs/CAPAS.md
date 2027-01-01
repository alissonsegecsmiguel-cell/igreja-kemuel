# Design system das capas do blog e do app

Versão 1.0, aprovada pelo Alisson em 01/01/2027.
Vale apenas para capas de artigo. O resto do site segue `assets/design_system.html`.

## Ideia em uma frase

Cada artigo é a capa de um livro de aventura: uma cena pintada à mão, com um momento em movimento, que se desfaz em papel creme.

## O que vem das referências

| De onde | O que usamos | O que não usamos |
|---|---|---|
| Nárnia (HarperCollins Brasil, ilustrações de Pauline Baynes) | traço de nanquim com aquarela, fundo que se dissolve no papel, cena clara e legível, dourado | personagens, criaturas, logotipo, composições |
| Harry Potter (capas de Mary GrandPré, Selznick, Kay) | céu dramático, luz quente contra azul, movimento em diagonal, moldura natural em arco | personagens, símbolos, letreiro, composições |

Referências guardadas em `referencias/capas-livro-ilustrado/` (fora do Git e do site).

## Regras da cena

1. **Um momento, não um conceito.** Alguém fazendo algo: caminhando, olhando, abrindo, esperando.
2. **A cena nasce do texto.** Uma imagem ou passagem do artigo vira a situação.
3. **Um personagem principal**, no máximo um secundário e um animal.
4. **Duas forças:** sombra de um lado, luz quente do outro. A luz mostra para onde o texto vai.
5. **Moldura natural:** galhos, nuvens ou rochas fechando o alto e um dos lados.
6. **Movimento:** caminho, vento, folhas ou capa, em diagonal.

## Acabamento

- Nanquim firme com aquarela e guache, grão de papel visível.
- Bordas irregulares de pincel dissolvendo em papel creme `#F4F0E8` (o mesmo `--paper-warm` do site), sempre à esquerda e embaixo.
- Cores: creme, azul noite, verde musgo, dourado âmbar e um toque de terracota (na roupa do personagem principal, como marca da série).
- Sem moldura reta, sem degradê digital, sem aparência de foto ou de 3D.

## Formato e cortes

- Arte mestre horizontal 3:2, no mínimo 1536 × 1024.
- Cortes usados: 3:2 (blog), faixa larga (cartão do app) e 1200 × 630 (WhatsApp). Rostos e o foco da cena ficam no miolo, com folga de 12% em cima e embaixo.
- Terço de baixo calmo. A capa aparece inteira: o destaque do /blog põe o texto ao lado ou embaixo, nunca por cima.

## Título

A arte **não leva letras**. O título já aparece ao lado, em texto de verdade (lido por leitor de tela e pela busca), e os cortes cortariam o letreiro.
Se um dia a capa precisar de título (peça para rede social), ele é aplicado depois, por cima, com a fonte do site, nunca desenhado pelo gerador de imagem.

## Nunca

- Personagens ou marcas de Nárnia, Harry Potter ou outra obra; imitar artista vivo.
- Deus ou Jesus representados, auréolas, santos ou iconografia católica.
- Pessoas reais, membros da igreja ou acontecimentos reais da igreja.
- Violência gráfica, demônios, texto ou assinatura dentro da arte.

## Como produzir

1. Ler o artigo e escrever a cena em duas frases (quem, fazendo o quê, onde, de onde vem a luz).
2. Gerar no Codex (gerador de imagem), com o pedido base abaixo mais a cena.
3. Conferir: mãos, rostos, letras acidentais, cortes nos três formatos e semelhança com obra conhecida.
4. Mostrar ao Alisson antes de publicar.
5. Crédito: `Ilustração original criada com inteligência artificial para a Igreja Kemuel.` Registrar em `dados/creditos-imagens.json`. A legenda descreve a cena.

### Pedido base

```
Original hand-painted storybook cover illustration in the spirit of classic mid-century fantasy book
illustration: confident dark ink linework with rich watercolor and gouache, visible paper grain, warm
golden light against deep blues and greens, dramatic sky, sweeping diagonal movement, a natural framing
arch made of trees or clouds. The painting dissolves with soft irregular brush edges into warm cream
paper (#F4F0E8) along the left and bottom borders. Landscape 3:2. Main subject in the central area with
safe margins for 1200x630 crop. Lower third calm. No text, letters, logos, borders or watermarks.
Invented characters only, nothing from Narnia, Harry Potter or any franchise. No halos, no saints, no
depiction of God or Jesus.
SCENE: ...
```

## Ao trocar uma capa

- As imagens do site ficam guardadas no navegador por um ano. Toda troca de capa exige aumentar `capa_versao` no front matter do artigo (inteiro positivo; na primeira troca de uma capa sem versão, usar `2`). A montagem acrescenta `?v=N` a todas as URLs da capa, inclusive AVIF, cards, prévia social e feed do app, para quem já visitou receber a arte nova. Sem o campo, os endereços permanecem iguais.
- Atualizar também os metadados de origem, quando existirem, a legenda, o crédito e o registro em `dados/creditos-imagens.json`; preservar os originais antigos. Conferir os cortes antes de publicar.
