class SudokuBoard:
    def __init__(self, board):
        self.board = board

    def __str__(self):
        return '\n'.join(' '.join(str(num) if num != 0 else '.' for num in row) for row in self.board)

    def find_empty(self):
        for r in range(9):
            for c in range(9):
                if self.board[r][c] == 0:
                    return r, c
        return None

    def valid_in_row(self, row, num):
        return num not in self.board[row]

    def valid_in_col(self, col, num):
        return all(self.board[r][col] != num for r in range(9))

    def valid_in_square(self, row, col, num):
        sr, sc = (row // 3) * 3, (col // 3) * 3
        for r in range(sr, sr + 3):
            for c in range(sc, sc + 3):
                if self.board[r][c] == num:
                    return False
        return True

    def is_valid(self, row, col, num):
        return (self.valid_in_row(row, num)
                and self.valid_in_col(col, num)
                and self.valid_in_square(row, col, num))

    def solve(self):
        empty = self.find_empty()
        if not empty:
            return True
        r, c = empty
        for num in range(1, 10):
            if self.is_valid(r, c, num):
                self.board[r][c] = num
                if self.solve():
                    return True
                self.board[r][c] = 0
        return False


if __name__ == "__main__":
    puzzle = [
        [0, 0, 2, 0, 0, 8, 0, 0, 0],
        [0, 0, 0, 0, 0, 3, 7, 6, 2],
        [4, 3, 0, 0, 0, 0, 8, 0, 0],
        [0, 5, 0, 0, 3, 0, 0, 9, 0],
        [0, 4, 0, 0, 0, 0, 0, 2, 6],
        [0, 0, 0, 4, 6, 7, 0, 0, 0],
        [0, 8, 6, 7, 0, 4, 0, 0, 0],
        [0, 0, 0, 5, 1, 9, 0, 0, 8],
        [1, 7, 0, 0, 0, 6, 0, 0, 5]
    ]

    board = SudokuBoard(puzzle)
    print("Puzzle:")
    print(board)
    if board.solve():
        print("\nSolved:")
        print(board)
    else:
        print("No solution found.")