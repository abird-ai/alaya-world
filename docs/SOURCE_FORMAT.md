# Source metadata v1

These are small authoring records, not the runtime world-pack format. Their
current validator is [src/source.ts](../src/source.ts). Runtime schemas will
be defined with the first qualified application reader, not inferred from
these records.

## atlas/sources.json

`schema: 1`, `kind: "source-registry"`, `regions: SourceRegion[]`.
Each source region has exactly:

| Field | Meaning |
| --- | --- |
| id | Stable logical region ID, initially earth/sg, earth/in, earth/gb, earth/us |
| name | Display name |
| countryCode | Two-letter country code; GB for the alaya-world-uk repository |
| repository | Public GitHub HTTPS repository URL, without credentials/query/fragment |
| path | Repository-relative content directory, initially "." |
| branch | Source development branch, initially main |

Region IDs and repository/path pairs are unique. Different future regions
may be authored in different directories of the same repository.

A branch names where authors work. A build must pin the actual source commit
and trusted compiler revision; it must never use a mutable branch as artifact
provenance.

## Regional region.json

The same source-region fields plus `schema:1`, `kind:"region-source"`,
`stage:"planned"`, and `coordinateSystem:"WGS84"`.

The seed validator accepts planned regions only. This is intentional: no
metadata change here can claim published or arrival-enabled coverage. Later
authoring states require an explicit contract change. Runtime coordinates
will use an explicit local metric frame; WGS84 describes geographic input
identity, not GPU or collision coordinates.

## Regional sources.json

`schema:1`, `kind:"candidate-sources"`, `sources: CandidateSource[]`.
A candidate has `id`, `name`, `url`, `notes`,
`status:"candidate"`, `imported:false`, `licenseReview:"pending"`.

This list covers candidates only. Move an acquired source out of the list
and document the exact input, version/date, rights and attribution with
the regional data. The list makes no claims about other files.

## Scope of check

Validate exact record fields, safe IDs/paths and HTTPS URLs, uniqueness,
regional/central identity consistency and the candidate-only declarations.
The checker reads JSON only; it does not run Blender or contributor code,
fetch URLs, infer geographical coverage or validate meshes.
