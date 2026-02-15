export interface ParsedPage {
  pageNumber: number;
  text: string;
}

export interface ChapterInfo {
  chapterNumber: number;
  title: string;
  startPage: number;
  endPage: number;
}

export interface ParsedBook {
  title: string;
  author: string;
  filePath: string;
  totalPages: number;
  chapters: ChapterInfo[];
  pages: ParsedPage[];
}
