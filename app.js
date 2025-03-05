const { useState, useEffect, useMemo, useCallback, createContext, useContext, useSyncExternalStore } = React;

// Context for WebsimSocket
const RoomContext = createContext();

function useRoom() {
  return useContext(RoomContext);
}

function useBooks() {
  const room = useRoom();
  return useSyncExternalStore(
    room.collection('book').subscribe,
    room.collection('book').getList
  );
}

function App() {
  const [room] = useState(() => new WebsimSocket());
  const [creatorUsername, setCreatorUsername] = useState("");
  
  useEffect(() => {
    const fetchCreator = async () => {
      try {
        const creator = await window.websim.getCreatedBy();
        setCreatorUsername(creator.username);
      } catch (error) {
        console.error("Error fetching creator:", error);
      }
    };
    
    fetchCreator();
  }, []);

  return (
    <RoomContext.Provider value={room}>
      <div className="app-container">
        <Header />
        <MainContent creatorUsername={creatorUsername} />
      </div>
    </RoomContext.Provider>
  );
}

function Header() {
  return (
    <header>
      <h1>This Book Does Not Exist</h1>
      <p>Generate fictional books that seem real but are entirely AI-created</p>
    </header>
  );
}

function MainContent({ creatorUsername }) {
  const [activeTab, setActiveTab] = useState('create');
  
  return (
    <main>
      <div className="tabs">
        <div 
          className={`tab ${activeTab === 'create' ? 'active' : ''}`}
          onClick={() => setActiveTab('create')}
        >
          Create Book
        </div>
        <div 
          className={`tab ${activeTab === 'gallery' ? 'active' : ''}`}
          onClick={() => setActiveTab('gallery')}
        >
          Book Gallery
        </div>
      </div>
      
      {activeTab === 'create' ? (
        <BookCreator creatorUsername={creatorUsername} />
      ) : (
        <BookGallery />
      )}
    </main>
  );
}

function BookCreator() {
  const room = useRoom();
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStep, setCurrentStep] = useState('');
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    
    try {
      setIsGenerating(true);
      setCurrentStep('Generating book details...');
      
      // Generate book details
      const bookDetails = await BookGenerator.generateBookDetails(prompt);
      
      setCurrentStep('Creating book cover...');
      // Generate book cover
      const coverUrl = await BookGenerator.generateBookCover(bookDetails);
      
      setCurrentStep('Saving book...');
      // Save to collection
      await room.collection('book').create({
        title: bookDetails.title,
        author: bookDetails.author,
        genre: bookDetails.genre,
        description: bookDetails.description,
        synopsis: bookDetails.synopsis,
        year: bookDetails.year,
        themes: bookDetails.themes,
        reviewQuote: bookDetails.reviewQuote,
        coverUrl: coverUrl,
        promptUsed: prompt
      });
      
      // Reset the form
      setPrompt('');
      setCurrentStep('');
    } catch (error) {
      console.error("Error in book generation process:", error);
      setCurrentStep(`Error: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };
  
  return (
    <div className="book-creator">
      <h2>Create a New Book</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="prompt">Describe the book you want to create:</label>
          <textarea 
            id="prompt" 
            value={prompt} 
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., 'A cyberpunk novel about a detective who solves crimes in virtual reality' or 'A heartwarming story about a journey through time'"
            disabled={isGenerating}
            required
          />
        </div>
        
        <button type="submit" disabled={isGenerating || !prompt.trim()}>
          {isGenerating ? 'Generating...' : 'Create Book'}
        </button>
        
        {isGenerating && (
          <div className="loading">
            <div className="loading-spinner"></div>
            <div>{currentStep}</div>
          </div>
        )}
      </form>
    </div>
  );
}

function BookGallery() {
  const books = useBooks();
  const [selectedBook, setSelectedBook] = useState(null);
  
  // Sort books by newest first
  const sortedBooks = useMemo(() => {
    return [...books].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [books]);
  
  return (
    <div>
      <h2>Book Gallery</h2>
      
      {sortedBooks.length === 0 ? (
        <div className="empty-state">
          <p>No books have been created yet. Be the first to create one!</p>
        </div>
      ) : (
        <div className="book-gallery">
          {sortedBooks.map(book => (
            <BookCard 
              key={book.id} 
              book={book} 
              onViewDetails={() => setSelectedBook(book)} 
            />
          ))}
        </div>
      )}
      
      {selectedBook && (
        <BookDetailsModal 
          book={selectedBook} 
          onClose={() => setSelectedBook(null)} 
        />
      )}
    </div>
  );
}

function BookCard({ book, onViewDetails }) {
  return (
    <div className="book-card">
      <div className="book-cover">
        <img src={book.coverUrl} alt={`Cover of ${book.title}`} />
      </div>
      <div className="book-info">
        <div className="book-title">{book.title}</div>
        <div className="book-author">by {book.author}</div>
        <div className="created-by">
          <img 
            src={`https://images.websim.ai/avatar/${book.username}`} 
            alt={`${book.username}'s avatar`} 
            className="user-avatar" 
          />
          Generated by {book.username}
        </div>
        <div className="book-description">{book.description}</div>
        <button className="book-details-btn" onClick={onViewDetails}>View Details</button>
      </div>
    </div>
  );
}

function BookDetailsModal({ book, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
  
  return (
    <div className="book-modal" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Book Details</h2>
          <button className="close-modal" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="modal-cover">
            <img src={book.coverUrl} alt={`Cover of ${book.title}`} />
          </div>
          <div className="modal-text">
            <h2 className="modal-title">{book.title}</h2>
            <div className="modal-author">by {book.author} ({book.year})</div>
            <div className="created-by">
              <img 
                src={`https://images.websim.ai/avatar/${book.username}`} 
                alt={`${book.username}'s avatar`} 
                className="user-avatar" 
              />
              Generated by {book.username}
            </div>
            
            <p className="modal-description">{book.description}</p>
            
            <h3 className="section-title">Synopsis</h3>
            <p>{book.synopsis}</p>
            
            <h3 className="section-title">Genres and Themes</h3>
            <p><strong>Genre:</strong> {book.genre}</p>
            <p><strong>Themes:</strong> {book.themes.join(', ')}</p>
            
            <h3 className="section-title">Review</h3>
            <p><em>"{book.reviewQuote}"</em></p>
            
            <h3 className="section-title">Prompt Used</h3>
            <p>{book.promptUsed}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);

