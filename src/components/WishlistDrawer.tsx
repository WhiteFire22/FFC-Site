import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, X, ShoppingBag } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';

interface WishlistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (productId: number) => void;
}

export default function WishlistDrawer({ isOpen, onClose, onSelectProduct }: WishlistDrawerProps) {
  const { wishlist, toggleWishlist } = useFirebase();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
          />
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-[70] flex flex-col"
          >
            <div className="p-6 border-b flex items-center justify-between font-heading">
              <div className="flex items-center gap-2">
                <Heart className="text-brand-primary fill-brand-primary" size={24} />
                <h3 className="text-xl font-heading font-bold">Your Wish-List ({wishlist.length})</h3>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                <X />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {wishlist.length === 0 ? (
                <div className="text-center py-20 flex flex-col items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-brand-primary/5 flex items-center justify-center text-brand-primary">
                    <Heart size={28} />
                  </div>
                  <div>
                    <p className="text-gray-500 font-bold">Your wish-list is empty!</p>
                    <p className="text-gray-400 text-xs mt-1">Tap the heart on items you love to save them here.</p>
                  </div>
                  <button 
                    onClick={onClose}
                    className="mt-2 text-brand-primary font-bold underline text-sm hover:text-brand-primary/80 transition-colors"
                  >
                    Continue shopping
                  </button>
                </div>
              ) : (
                wishlist.map((item, idx) => (
                  <div key={item.productId || idx} className="flex gap-4 items-center bg-gray-50/50 p-4 rounded-3xl border border-gray-100 relative group animate-fade-in">
                    <div className="w-20 h-20 bg-gray-100 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center">
                      {item.thumbnail_url ? (
                        <img 
                          src={item.thumbnail_url} 
                          alt={item.name} 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ShoppingBag className="text-gray-300" size={24} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-gray-900 truncate text-base">{item.name}</h4>
                      <p className="text-brand-primary font-bold text-sm mt-0.5">$24.99</p>
                      
                      <div className="flex items-center gap-3 mt-3">
                        <button 
                          onClick={() => {
                            onClose();
                            onSelectProduct(Number(item.productId));
                          }}
                          className="px-4 py-1.5 bg-brand-primary text-white text-xs font-black rounded-xl hover:scale-105 active:scale-95 transition-transform flex items-center gap-1.5 shadow-md shadow-brand-primary/10"
                        >
                          <ShoppingBag size={12} />
                          Add to Bag
                        </button>
                        
                        <button 
                          onClick={() => toggleWishlist({ id: item.productId, name: item.name, thumbnail_url: item.thumbnail_url })}
                          className="text-xs text-gray-400 hover:text-red-500 font-bold transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
