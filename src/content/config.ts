import { defineCollection, z } from "astro:content";

const blog = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    image: z.string().optional(),
    githubRepository: z.string().regex(/^[\w-]+\/[\w.-]+$/).optional(),
    draft: z.boolean().optional()
  }),
});

const projects = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    url: z.string().optional(),
    tag: z.string().optional(),
    order: z.number().default(0),
  }),
});

const papers = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    authors: z.string(),
    venue: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    pdfUrl: z.string().optional(),
    externalUrl: z.string().optional(),
  }),
});

export const collections = { blog, projects, papers };
