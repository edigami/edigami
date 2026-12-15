---
"@edigami/x12-core": minor
---

Add `readSegments`, which reads X12 text into its segments with the delimiters its ISA declares (RFC 00003, decisions 3 and 7). It takes the text as chunks of any size and yields the delimiters, the ISA's issues, then each segment with its elements, `offset` and `segmentNumber`. Text left after the last terminator comes last, as `unterminated`. One CR, LF or CRLF right after a terminator is skipped; nothing else is trimmed, so a space or a tab in an element is data. Splitting the text into chunks anywhere, inside ISA or between a CR and its LF included, gives the same result as reading it whole.
