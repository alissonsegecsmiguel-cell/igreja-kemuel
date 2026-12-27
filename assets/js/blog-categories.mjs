// Categoria principal e etiquetas adicionais compartilham apresentação e filtros.
export const categoryKey = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const postCategories = post => [...new Map([post.categoria, ...(post.etiquetas || [])].filter(Boolean).map(label => [categoryKey(label), label])).values()];
export const categoryLabel = post => postCategories(post).join(' · ');
export const categoryKeys = post => postCategories(post).map(categoryKey);
export const matchesCategory = (post, category) => category === 'todos' || categoryKeys(post).includes(category);
