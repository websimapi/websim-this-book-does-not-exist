class BookGenerator {
  static async generateBookDetails(prompt) {
    try {
      const completion = await websim.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You are an expert at creating fictional books with compelling titles, authors, genres, and descriptions.
Given a prompt, generate a fictional book with detailed information.
Respond directly with JSON, following this JSON schema, and no other text:
{
  title: string;
  author: string;
  genre: string;
  description: string;
  synopsis: string;
  year: number;
  themes: string[];
  reviewQuote: string;
}
The synopsis should be a compelling 2-3 paragraph summary that would appear on the back cover.
The description should be short (1-2 sentences).
Ensure the book feels authentic and intriguing.`
          },
          {
            role: "user",
            content: prompt
          }
        ],
        json: true
      });

      return JSON.parse(completion.content);
    } catch (error) {
      console.error("Error generating book details:", error);
      throw error;
    }
  }

  static async generateBookCover(bookDetails) {
    try {
      const prompt = `Create a book cover for a book titled "${bookDetails.title}" by ${bookDetails.author}. 
      It's a ${bookDetails.genre} book with these themes: ${bookDetails.themes.join(', ')}. 
      The book is about: ${bookDetails.description}. 
      Make it look like a professional book cover with the title and author name visible.
      The image should be high quality, detailed, and suitable for a book cover in portrait orientation.`;

      const result = await websim.imageGen({
        prompt: prompt,
        aspect_ratio: "2:3"
      });

      return result.url;
    } catch (error) {
      console.error("Error generating book cover:", error);
      throw error;
    }
  }
}

window.BookGenerator = BookGenerator;

