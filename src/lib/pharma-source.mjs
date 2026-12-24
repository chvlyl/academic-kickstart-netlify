import { existsSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';

const path = process.env.AI_FOR_PHARMA_ZH;
if (process.env.GITHUB_ACTIONS && !path) throw new Error('Missing verified pharma release.');
const candidate = path ?? resolve('../../../MyBook/AIforPharm/.local/input/zh');
export const pharmaRoot = path || existsSync(candidate + '/book.json') ? realpathSync(candidate) : undefined;
