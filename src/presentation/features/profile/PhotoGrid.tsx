import React, { useState } from 'react';
import type { Post } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';

interface PhotoGridProps {
  posts: Post[];
}

export const PhotoGrid: React.FC<PhotoGridProps> = ({ posts }) => {
  const [selectedPhoto, setSelectedPhoto] = useState<Post | null>(null);
  const photos = posts.filter((post) => Boolean(post.image));

  return (
    <>
      <Card>
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">Fotos</h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">{photos.length}</span>
        </div>

        {photos.length === 0 ? (
          <p className="text-slate-500 dark:text-slate-400 text-sm">Nenhuma foto publicada ainda.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((post) => (
              <button
                type="button"
                key={post.id}
                onClick={() => setSelectedPhoto(post)}
                className="aspect-square overflow-hidden rounded-xl group border border-slate-200/70 dark:border-slate-800"
                aria-label="Abrir foto"
              >
                <img
                  src={post.image}
                  alt={post.content}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        )}
      </Card>

      {selectedPhoto && selectedPhoto.image && (
        <div
          className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="max-w-3xl w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-slate-950">
              <img
                src={selectedPhoto.image}
                alt={selectedPhoto.content}
                referrerPolicy="no-referrer"
                className="w-full max-h-[68vh] object-contain"
              />
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center"
                aria-label="Fechar foto"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div className="p-4 flex items-start justify-between gap-4">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{selectedPhoto.content}</p>
              <span className="text-xs text-slate-400 shrink-0">{selectedPhoto.timestamp}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
