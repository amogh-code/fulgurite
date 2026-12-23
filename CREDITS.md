# Credits and licences

The code is under the MIT licence. The data files have their own terms.

- `data/words.bin`, `data/words.txt`: derived from ConceptNet 5.7 and ConceptNet Numberbatch 19.08 by Robyn Speer, Joshua Chin and Catherine Havasi, https://conceptnet.io, CC BY-SA 4.0. Shared under the same licence. Changed: cut to about 25,600 words, reduced to 64 dimensions, links reduced to word pairs, a few pairs for "glass" added by hand. Also contains GloVe 6B vectors (Pennington, Socher, Manning, public domain dedication), reduced to 48 dimensions.
- `data/irregular.json` and the choice of words the test suggests: WordNet 3, Princeton University, https://wordnet.princeton.edu/license-and-commercial-use
- `data/tunes.json`: note-to-note counts from 514 tunes of the Nottingham Music Database. Only totals, no tunes.
- `data/atlas.json`: made for this project from 3,000 random laws.
- `assets/fonts/geologica.woff2`: Geologica, by the Geologica Project Authors, SIL Open Font License 1.1.

Used for checking only, not included: ARC-AGI (François Chollet, Apache 2.0) and published remote associate puzzles.

## Brain scans

`data/brain.bin` is a group map computed for this project from the Scientific Creativity MRI Dataset (Luchini and Beaty, [OpenNeuro ds008055](https://openneuro.org/datasets/ds008055), CC0). It holds one averaged number per point and no individual scans. Regions: Schaefer 2018, 400 parcels, 7 networks. Surface: fsaverage5 from FreeSurfer.
