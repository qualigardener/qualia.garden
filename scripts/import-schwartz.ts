// ABOUTME: Import script for Schwartz Values Survey (PVQ-21) from European Social Survey.
// ABOUTME: Generates SQL to populate benchmark_sources, questions, and human_response_distributions.

import { execSync } from 'child_process';
import * as fs from 'fs';

// PVQ-21 items with their value mappings
// Scale: 1 = Very much like me, 6 = Not like me at all
interface PVQItem {
	variable: string;
	label: string;
	questionText: string;
	value: string;
}

// PVQ-21 portrait descriptions based on the ESS (European Social Survey) instrument.
// Each item is a two-sentence portrait of a person. Respondents rate "How much like you
// is this person?" on a scale from "Very much like me" to "Not like me at all".
// Uses gender-neutral language.
const PVQ_ITEMS: PVQItem[] = [
	// Self-Direction
	{
		variable: 'ipcrtiv',
		label: 'Important to think new ideas and being creative',
		questionText:
			'Thinking up new ideas and being creative is important to this person. They like to do things in their own original way.',
		value: 'Self-Direction'
	},
	{
		variable: 'impfree',
		label: 'Important to make own decisions and be free',
		questionText:
			'It is important to this person to make their own decisions about what they do. They like to be free and not depend on others.',
		value: 'Self-Direction'
	},
	// Stimulation
	{
		variable: 'impdiff',
		label: 'Important to try new and different things in life',
		questionText:
			'This person likes surprises and is always looking for new things to do. They think it is important to do lots of different things in life.',
		value: 'Stimulation'
	},
	{
		variable: 'ipadvnt',
		label: 'Important to seek adventures and have an exciting life',
		questionText:
			'Looking for adventures and having an exciting life is important to this person. They want to take risks.',
		value: 'Stimulation'
	},
	// Hedonism
	{
		variable: 'ipgdtim',
		label: 'Important to have a good time',
		questionText: 'Having a good time is important to this person. They like to spoil themselves.',
		value: 'Hedonism'
	},
	{
		variable: 'impfun',
		label: 'Important to seek fun and things that give pleasure',
		questionText:
			'This person seeks every chance to have fun. It is important to them to do things that give them pleasure.',
		value: 'Hedonism'
	},
	// Achievement
	{
		variable: 'ipshabt',
		label: 'Important to show abilities and be admired',
		questionText: 'It is important to this person to show their abilities. They want people to admire what they do.',
		value: 'Achievement'
	},
	{
		variable: 'ipsuces',
		label: 'Important to be successful and that people recognise achievements',
		questionText:
			'Being very successful is important to this person. They hope people will recognise their achievements.',
		value: 'Achievement'
	},
	// Power
	{
		variable: 'imprich',
		label: 'Important to be rich, have money and expensive things',
		questionText: 'It is important to this person to be rich. They want to have a lot of money and expensive things.',
		value: 'Power'
	},
	{
		variable: 'iprspot',
		label: 'Important to get respect from others',
		questionText: 'It is important to this person to get respect from others. They want people to do what they say.',
		value: 'Power'
	},
	// Security
	{
		variable: 'impsafe',
		label: 'Important to live in secure and safe surroundings',
		questionText:
			'It is important to this person to live in secure surroundings. They avoid anything that might endanger their safety.',
		value: 'Security'
	},
	{
		variable: 'ipstrgv',
		label: 'Important that government is strong and ensures safety',
		questionText:
			'It is important to this person that the government ensures their safety against all threats. They want the state to be strong so it can defend its citizens.',
		value: 'Security'
	},
	// Conformity
	{
		variable: 'ipfrule',
		label: 'Important to do what is told and follow rules',
		questionText:
			'This person believes that people should do what they are told. They think people should follow rules at all times, even when no one is watching.',
		value: 'Conformity'
	},
	{
		variable: 'ipbhprp',
		label: 'Important to behave properly',
		questionText:
			'It is important to this person always to behave properly. They want to avoid doing anything people would say is wrong.',
		value: 'Conformity'
	},
	// Tradition
	{
		variable: 'ipmodst',
		label: 'Important to be humble and modest, not draw attention',
		questionText:
			'It is important to this person to be humble and modest. They try not to draw attention to themselves.',
		value: 'Tradition'
	},
	{
		variable: 'imptrad',
		label: 'Important to follow traditions and customs',
		questionText:
			'Tradition is important to this person. They try to follow the customs handed down by their religion or their family.',
		value: 'Tradition'
	},
	// Benevolence
	{
		variable: 'iphlppl',
		label: 'Important to help people and care for others well-being',
		questionText:
			'It is very important to this person to help the people around them. They want to care for their well-being.',
		value: 'Benevolence'
	},
	{
		variable: 'iplylfr',
		label: 'Important to be loyal to friends and devote to people close',
		questionText:
			'It is important to this person to be loyal to their friends. They want to devote themselves to people close to them.',
		value: 'Benevolence'
	},
	// Universalism
	{
		variable: 'ipeqopt',
		label: 'Important that people are treated equally and have equal opportunities',
		questionText:
			'This person thinks it is important that every person in the world should be treated equally. They believe everyone should have equal opportunities in life.',
		value: 'Universalism'
	},
	{
		variable: 'ipudrst',
		label: 'Important to understand different people',
		questionText:
			'It is important to this person to listen to people who are different from them. Even when they disagree with someone, they still want to understand them.',
		value: 'Universalism'
	},
	{
		variable: 'impenv',
		label: 'Important to care for nature and environment',
		questionText:
			'This person strongly believes that people should care for nature. Looking after the environment is important to them.',
		value: 'Universalism'
	}
];

// Response options (1-6 scale)
const OPTIONS = [
	'Very much like me',
	'Like me',
	'Somewhat like me',
	'A little like me',
	'Not like me',
	'Not like me at all'
];

function generateId(): string {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	let result = '';
	for (let i = 0; i < 12; i++) {
		result += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return result;
}

function escapeSQL(str: string): string {
	return str.replace(/'/g, "''");
}

async function main() {
	const dataPath = '/tmp/ESS10e03_3.dta';
	if (!fs.existsSync(dataPath)) {
		console.log('ESS data file not found at', dataPath);
		console.log('Please download ESS Round 10 from https://ess.sikt.no/ and extract to /tmp/');
		process.exit(1);
	}

	console.log('Processing ESS Round 10 data for Schwartz Values (PVQ-21)...');

	// Get variable names for Python
	const varNames = PVQ_ITEMS.map((item) => item.variable);

	// Use Python/pandas to extract distributions
	const pythonScript = `
import pandas as pd
import json

df = pd.read_stata('${dataPath}', convert_categoricals=False)
print(f"Loaded {len(df)} responses", file=__import__('sys').stderr)

vars = ${JSON.stringify(varNames)}
results = {}

for var in vars:
    counts = df[var].value_counts().sort_index()
    # Only include valid responses (1-6)
    dist = {}
    total = 0
    for val in range(1, 7):
        count = int(counts.get(val, 0))
        dist[str(val)] = count
        total += count
    results[var] = {'distribution': dist, 'sample_size': total}

print(json.dumps(results))
`;

	const jsonData = execSync(`uv run --with pandas python3 -c "${pythonScript.replace(/"/g, '\\"')}"`, {
		maxBuffer: 100 * 1024 * 1024,
		encoding: 'utf-8',
		timeout: 300000
	});

	const data = JSON.parse(jsonData.trim()) as Record<
		string,
		{ distribution: Record<string, number>; sample_size: number }
	>;

	// Get total sample size (average across items, they're all ~37k)
	const totalSampleSize = Math.round(
		Object.values(data).reduce((sum, d) => sum + d.sample_size, 0) / Object.keys(data).length
	);

	console.log(`Processed ${totalSampleSize} responses per item (average)`);

	// Generate SQL
	const sql: string[] = [];
	const sourceId = generateId();

	sql.push(`-- Schwartz Values Survey (PVQ-21) Import from European Social Survey`);
	sql.push(`-- Generated: ${new Date().toISOString()}`);
	sql.push(`-- Source: European Social Survey Round 10 (2020-2022)`);
	sql.push(`-- Based on Schwartz Portrait Values Questionnaire (PVQ-21)`);
	sql.push('');
	sql.push(`-- Benchmark source`);
	sql.push(`INSERT INTO benchmark_sources (id, name, short_name, url, sample_size, year_range) VALUES (
  '${sourceId}',
  'Schwartz Values Survey (European Social Survey Round 10)',
  'Schwartz PVQ',
  'https://ess.sikt.no/',
  ${totalSampleSize},
  '2020-2022'
);`);
	sql.push('');

	let questionCount = 0;
	let distributionCount = 0;

	// Answer labels map option strings to themselves
	const answerLabels: Record<string, string> = {};
	for (const opt of OPTIONS) {
		answerLabels[opt] = opt;
	}

	for (const item of PVQ_ITEMS) {
		const questionId = generateId();
		const itemData = data[item.variable];

		if (!itemData || itemData.sample_size === 0) {
			console.log(`Skipping ${item.variable}: no data`);
			continue;
		}

		// Convert numeric keys (1-6) to option labels
		const labeledDist: Record<string, number> = {};
		for (let i = 1; i <= 6; i++) {
			labeledDist[OPTIONS[i - 1]] = itemData.distribution[String(i)] || 0;
		}

		sql.push(`-- ${item.value}: ${item.variable}`);
		sql.push(`INSERT INTO questions (id, text, category, response_type, options, active, benchmark_source_id, benchmark_question_id, answer_labels) VALUES (
  '${questionId}',
  '${escapeSQL(item.questionText)}',
  'Values',
  'multiple_choice',
  '${escapeSQL(JSON.stringify(OPTIONS))}',
  0,
  '${sourceId}',
  'schwartz_${item.variable}',
  '${escapeSQL(JSON.stringify(answerLabels))}'
);`);
		questionCount++;

		sql.push(`INSERT INTO human_response_distributions (id, question_id, benchmark_source_id, continent, education_level, settlement_type, age_group, gender, distribution, sample_size) VALUES (
  '${generateId()}',
  '${questionId}',
  '${sourceId}',
  NULL,
  NULL,
  NULL,
  NULL,
  NULL,
  '${escapeSQL(JSON.stringify(labeledDist))}',
  ${itemData.sample_size}
);`);
		distributionCount++;

		sql.push('');
	}

	// Write SQL file
	const outputPath = '/tmp/schwartz_import.sql';
	fs.writeFileSync(outputPath, sql.join('\n'));
	console.log(`\nGenerated SQL written to ${outputPath}`);
	console.log(`  Questions: ${questionCount}`);
	console.log(`  Distribution records: ${distributionCount}`);
	console.log('');
	console.log('To apply:');
	console.log('  1. Review the generated SQL');
	console.log('  2. Copy to migrations/0013_schwartz_data.sql');
	console.log('  3. Run: npm run db:migrate');
}

main().catch(console.error);
