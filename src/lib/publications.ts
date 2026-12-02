const publicationSources: Record<string, string> = {
  "arxiv.org": "arXiv",
  "inria.hal.science": "HAL",
  "sol.sbc.org.br": "SOL",
  "journals-sol.sbc.org.br": "SOL",
  "kdd2025.kdd.org": "KDD 2025",
  "link.springer.com": "SpringerLink",
  "gefgu.github.io": "En-AgentSociety",
};

export function publicationSource(url: string): string {
  const { hostname } = new URL(url);
  return publicationSources[hostname] ?? hostname;
}
