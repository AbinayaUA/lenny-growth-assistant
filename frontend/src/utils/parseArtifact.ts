export interface ParsedArtifact {
  type: 'markdown' | 'html';
  title?: string;
  content: string;
}

export interface ParseResult {
  cleanText: string;
  artifact: ParsedArtifact | null;
}

export function parseArtifact(rawText: string): ParseResult {
    if (!rawText) return { artifact: null, cleanText: '' };
    
    // 1. Clean up outer markdown code blocks if the LLM wrapped the whole response
    const preProcessedText = rawText
        .replace(/```xml\n?/gi, '')
        .replace(/```html\n?/gi, '')
        .replace(/```\n?/g, '');

    // 2. Flexible regex matching <artifact ...> ... </artifact>
    // Handles single/double quotes, spaces, case-insensitivity, and missing attributes
    const artifactRegex = /<artifact\b([^>]*)>([\s\S]*?)<\/artifact>/i;
    
    const match = preProcessedText.match(artifactRegex);

    if (match && match[2]) {
        let content = match[2].trim();

        // 3. Strip inner markdown code blocks if the LLM wrapped the content in backticks
        content = content
            .replace(/^```(?:markdown|html)?\n?/i, '')
            .replace(/\n?```$/i, '')
            .trim();

        const attributesString = match[1] || "";
        
        // Extract type and title safely
        const typeMatch = attributesString.match(/type=["']?([^"'\s>]+)["']?/i);
        const titleMatch = attributesString.match(/title=["']([^"']+)["']/i);

        let type: 'markdown' | 'html' = 'markdown';
        if (typeMatch && (typeMatch[1].toLowerCase() === 'html' || typeMatch[1].toLowerCase() === 'markdown')) {
            type = typeMatch[1].toLowerCase() as 'markdown' | 'html';
        } else {
            // Sniff the content to guess the type if the LLM omitted the type attribute
            const lowerContent = content.trim().toLowerCase();
            if (lowerContent.startsWith('<!doctype html') || lowerContent.startsWith('<html')) {
                type = 'html';
            }
        }
        
        const title = titleMatch ? titleMatch[1] : undefined;
        
        const cleanText = preProcessedText.replace(match[0], '').trim();

        return {
            artifact: {
                type,
                title,
                content
            },
            cleanText: cleanText || "Here is your generated content."
        };
    }

    // 4. Fallback if tags are missing entirely
    return { artifact: null, cleanText: preProcessedText };
}
