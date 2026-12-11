import { useState, type ChangeEvent, type DragEvent } from 'react';

interface Props {
  onLoad: (text: string, sourceName: string) => void;
  onError: (message: string) => void;
  currentSource: string;
}

const EXAMPLE_URL = `${import.meta.env.BASE_URL}examples/example.json`;

/** File picker, drag-and-drop area and example loader. Only reads text; parsing happens in the model layer. */
export function TraceLoader({ onLoad, onError, currentSource }: Props) {
  const [dragging, setDragging] = useState(false);

  const readFile = async (file: File | undefined) => {
    if (file) onLoad(await file.text(), file.name);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    void readFile(e.target.files?.[0]);
    e.target.value = ''; // allow reloading the same file
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void readFile(e.dataTransfer.files[0]);
  };

  const loadExample = async () => {
    try {
      const res = await fetch(EXAMPLE_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onLoad(await res.text(), 'example.json');
    } catch (err) {
      onError(`Impossible de charger l'exemple : ${(err as Error).message}`);
    }
  };

  return (
    <div
      className={`loader${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <label className="file-button">
        Charger un fichier JSON
        <input type="file" accept=".json,application/json" onChange={onPick} />
      </label>
      <button type="button" onClick={() => void loadExample()}>
        Charger l'exemple
      </button>
      <span className="hint">
        {currentSource ? `Trace : ${currentSource}` : 'ou déposez un fichier ici'}
      </span>
    </div>
  );
}
