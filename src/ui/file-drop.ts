import type { DragEvent } from 'react';
import './drag.css';

const hasFiles = (data: DataTransfer | null) => !!data?.types.includes('Files');

/** Área que recebe arquivos do computador. O botão de escolher arquivo continua sendo o caminho para teclado e toque. */
export function fileDrop(onFiles: (files: File[]) => void, enabled = true) {
  if (!enabled) return {};
  return {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      e.currentTarget.dataset.fileOver = '';
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) delete e.currentTarget.dataset.fileOver; },
    onDrop: (e: DragEvent<HTMLElement>) => {
      delete e.currentTarget.dataset.fileOver;
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files);
      if (files.length) onFiles(files);
    },
  };
}

/** Um arquivo solto fora de uma área abriria no lugar do site: aqui ele é recusado. */
export function blockStrayFiles() {
  const block = (e: globalThis.DragEvent) => {
    if (e.defaultPrevented || !hasFiles(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'none';
  };
  window.addEventListener('dragover', block);
  window.addEventListener('drop', block);
}
