// ABOUTME: Data loader for experimental maps page.
// ABOUTME: Thin wrapper around shared loadMapsData utility.

import type { PageServerLoad } from './$types';
import { loadMapsData, type MapsData } from '$lib/db/maps-data';

export type { ModelPoint, FamilyPoint, TagPoint, QuestionPoint } from '$lib/db/maps-data';

const empty: MapsData = {
	models: [],
	families: [],
	tags: [],
	questions: [],
	categories: []
};

export const load: PageServerLoad = async ({ platform }) => {
	if (!platform?.env?.DB) return empty;
	return loadMapsData(platform.env.DB);
};
