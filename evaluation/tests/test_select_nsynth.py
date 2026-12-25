from pathlib import Path

import pytest

from evaluation.scripts.select_nsynth import (
    INSTRUMENT_SOURCES,
    TARGET_MIDI_NOTES,
    NsynthExample,
    select_examples,
)


def _examples(acoustic_count: int, electronic_count: int) -> dict[int, list[NsynthExample]]:
    examples: dict[int, list[NsynthExample]] = {}
    for midi in TARGET_MIDI_NOTES:
        examples[midi] = [
            NsynthExample(
                note_str=f"{midi}_{source}_{index}",
                midi=midi,
                instrument_source=source,
                audio_path=Path(f"{midi}_{source}_{index}.wav"),
            )
            for source, count in (
                ("acoustic", acoustic_count),
                ("electronic", electronic_count),
            )
            for index in range(count)
        ]
    return examples


def test_select_examples_balances_both_sources_for_every_note() -> None:
    selected = select_examples(_examples(acoustic_count=2, electronic_count=5))

    assert len(selected) == len(TARGET_MIDI_NOTES) * len(INSTRUMENT_SOURCES) * 2
    for midi in TARGET_MIDI_NOTES:
        note_examples = [example for example, _ in selected if example.midi == midi]
        assert [example.instrument_source for example in note_examples].count("acoustic") == 2
        assert [example.instrument_source for example in note_examples].count("electronic") == 2


def test_select_examples_requires_both_sources_for_every_note() -> None:
    examples = _examples(acoustic_count=2, electronic_count=2)
    examples[TARGET_MIDI_NOTES[0]] = [
        example
        for example in examples[TARGET_MIDI_NOTES[0]]
        if example.instrument_source != "acoustic"
    ]

    with pytest.raises(ValueError, match="source-balanced set"):
        select_examples(examples)
