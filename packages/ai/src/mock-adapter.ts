/**
 * Mock provider (spec Phase 5 §10, D-1 item 6): for demos and e2e, only when chosen in Settings.
 * Nothing random: the answer is built from the input message alone, with fixed sentences, so the
 * same input always gives the same output. Analysis and discovery cite only the codes of the input's
 * facts list and its missing hạng mục; extraction proposes a few phrases only from a simple
 * statement about the KH (DR6-141, `mock-extraction.ts`; in English `mock-extraction-en.ts`), for the
 * trường of the input's `fields` list only, whatever the prompt.
 *
 * The input is the first `user` message, a JSON block: `{ mode, facts, missingCategories, … }` for
 * analysis / discovery, `{ note, fields }` for extraction (prompts §1.1, §4.1). An analysis or a
 * discovery is answered in English when the `system` message is an English prompt, else in
 * Vietnamese (English G5 §5.1).
 *
 * The answers themselves are `mockAnalysisOutput` / `mockDiscoveryOutput` of `schema.ts`, which the
 * seed of `db` writes too. They pass the mode's schema for every input the KYC gate lets through
 * (`kyc-gate.ts`): analysis needs at least one fact; discovery needs two strategy items, one per
 * missing hạng mục and one more when a fact is known, so the gate's facts and missing hạng mục are
 * enough. Other inputs get an answer the schema rejects, as a real model's could be.
 */
import { KYC_CATEGORIES, type KycCategory, type Language } from '@p2c/domain';
import type { AiAdapter, AiCompleteRequest, AiCompletion } from './adapter';
import { AiError } from './errors';
import { extractJson } from './extract-json';
import { mockExtractionOutput } from './mock-extraction';
import { mockExtractionOutputEn } from './mock-extraction-en';
import { analysisPromptEn } from './prompts/analysis';
import { discoveryPromptEn } from './prompts/discovery';
import { extractionPromptEn } from './prompts/extraction';
import {
  FACT_CODE,
  mockAnalysisOutput,
  mockDiscoveryOutput,
  type ExtractionOutput,
} from './schema';

const ENGLISH_PROMPTS: readonly string[] = [
  analysisPromptEn.system,
  discoveryPromptEn.system,
  extractionPromptEn.system,
];

export function createMockAdapter(): AiAdapter {
  return {
    complete: async (request) => answer(request),
  };
}

function answer(request: AiCompleteRequest): AiCompletion {
  const content = request.messages.find((message) => message.role === 'user')?.content ?? '';
  const json = extractJson(content);
  if (!json.found) throw new AiError('AI_BAD_REQUEST');
  // extractJson only finds `{…}` blocks, so the value is an object.
  const input = json.value as Record<string, unknown>;
  const output =
    typeof input['note'] === 'string'
      ? extractionOutput(input['note'], allowedFields(input['fields']))
      : (input['mode'] === 'discovery' ? mockDiscoveryOutput : mockAnalysisOutput)(
          factCodes(input['facts']),
          missingCategories(input['missingCategories']),
          languageOf(request),
        );
  return { content: JSON.stringify(output), promptTokens: 0, completionTokens: 0 };
}

/**
 * What either set of rules proposes from the note, each value in the language of the words it was
 * read from (English G5 §1.3, §5.2); a trường both propose, in a note in both languages, is
 * proposed by neither.
 */
function extractionOutput(note: string, fields: readonly string[]): ExtractionOutput {
  const facts = [mockExtractionOutput, mockExtractionOutputEn].flatMap(
    (rules) => rules(note, fields).facts,
  );
  return { facts: facts.filter((a) => facts.every((b) => a === b || a.field !== b.field)) };
}

function languageOf({ messages }: AiCompleteRequest): Language {
  const system = messages.find((message) => message.role === 'system')?.content;
  return system !== undefined && ENGLISH_PROMPTS.includes(system) ? 'en' : 'vi';
}

/** The `code` of each element of an input list (facts, missing hạng mục); none when not a list. */
function codesOf(value: unknown): unknown[] {
  const items: unknown[] = Array.isArray(value) ? value : [];
  return items.map((item) => (item as { code?: unknown } | null)?.code);
}

/** Codes of the facts list, in order; a `F…` word inside a fact's value is not a code. */
function factCodes(value: unknown): string[] {
  const codes = codesOf(value).filter(
    (code): code is string => typeof code === 'string' && FACT_CODE.test(code),
  );
  return [...new Set(codes)];
}

function missingCategories(value: unknown): KycCategory[] {
  const codes = codesOf(value);
  return KYC_CATEGORIES.filter((category) => codes.includes(category));
}

/** Trường of the input's `fields` list (prompts §4.1), so that V7 keeps what the Mock proposes. */
function allowedFields(value: unknown): string[] {
  const items: unknown[] = Array.isArray(value) ? value : [];
  return items
    .map((item) => (item as { field?: unknown } | null)?.field)
    .filter((field): field is string => typeof field === 'string');
}
