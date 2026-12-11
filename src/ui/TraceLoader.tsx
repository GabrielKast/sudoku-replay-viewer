import { useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';

interface Props {
  /** A local file was read: its text and name. */
  onFile: (text: string, fileName: string) => void;
  /** Load from an address (absolute, or relative to the app). */
  onUrl: (address: string) => void;
  currentSource: string;
  loading: boolean;
}

/** Served with the app, so a relative address works in dev and once deployed. */
export const EXAMPLE_ADDRESS = 'examples/example.json';

/** File picker, drag-and-drop area, URL field and example loader. Parsing happens in the model layer. */
export function TraceLoader({ onFile, onUrl, currentSource, loading }: Props) {
  const [dragging, setDragging] = useState(false);
  const [address, setAddress] = useState('');

  const readFile = async (file: File | undefined) => {
    if (file) onFile(await file.text(), file.name);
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

  const onSubmitUrl = (e: FormEvent) => {
    e.preventDefault();
    if (address.trim()) onUrl(address.trim());
  };

  return (
    <div
      className={`loader${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => {
        setDragging(false);
      }}
      onDrop={onDrop}
    >
      <div className="loader-row">
        <label className="file-button">
          Charger un fichier JSON
          <input type="file" accept=".json,application/json" onChange={onPick} />
        </label>
        <button type="button" onClick={() => onUrl(EXAMPLE_ADDRESS)} disabled={loading}>
          Charger l'exemple
        </button>
        <span className="hint">ou déposez un fichier ici</span>
      </div>

      <form className="loader-row url-form" onSubmit={onSubmitUrl}>
        <input
          type="text"
          inputMode="url"
          placeholder="https://…/trace.json"
          aria-label="Adresse d'une trace JSON"
          value={address}
          onChange={(e) => {
            setAddress(e.target.value);
          }}
        />
        <button type="submit" disabled={loading || !address.trim()}>
          Charger l'URL
        </button>
      </form>

      <p className="hint source" aria-live="polite">
        {loading ? 'Chargement…' : currentSource ? `Trace : ${currentSource}` : ' '}
      </p>
    </div>
  );
}
